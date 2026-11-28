<?php

namespace App\Support;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

/**
 * File storage for uploads (submissions, attachments, avatars).
 *
 * If S3_ENDPOINT / S3_BUCKET / S3_KEY / S3_SECRET are set, files go to an
 * S3-compatible bucket (Neon Object Storage, Cloudflare R2, AWS S3...) using
 * a tiny built-in SigV4 signer (no extra composer package needed).
 * Otherwise it falls back to the local "public" disk (NOT persistent on Vercel).
 */
class Media
{
    public static function enabled(): bool
    {
        return (bool) (env('S3_ENDPOINT') && env('S3_BUCKET') && env('S3_KEY') && env('S3_SECRET'));
    }

    public static function store(UploadedFile $file, string $dir): string
    {
        $ext = $file->getClientOriginalExtension() ?: $file->extension() ?: 'bin';
        $name = $dir.'/'.Str::uuid().'.'.strtolower($ext);

        if (! self::enabled()) {
            return $file->store($dir, 'public');
        }

        $body = file_get_contents($file->getRealPath());
        $headers = ['Content-Type' => $file->getMimeType() ?: 'application/octet-stream'];
        [$url, $signed] = self::sign('PUT', $name, hash('sha256', $body), $headers);
        $res = Http::withHeaders($signed)->withBody($body, $headers['Content-Type'])->put($url);
        if (! $res->successful()) {
            throw new \RuntimeException('Object storage upload failed: '.$res->status());
        }

        return $name;
    }

    public static function url(?string $path): ?string
    {
        if (! $path) {
            return null;
        }
        if (! self::enabled()) {
            return asset('storage/'.$path);
        }

        return self::presign($path, 604800);
    }

    private static function conf(): array
    {
        $ep = rtrim(env('S3_ENDPOINT'), '/');
        $p = parse_url($ep);

        return [
            'host' => $p['host'].(isset($p['port']) ? ':'.$p['port'] : ''),
            'scheme' => $p['scheme'] ?? 'https',
            'region' => env('S3_REGION', 'us-east-2'),
            'bucket' => env('S3_BUCKET'),
            'key' => env('S3_KEY'),
            'secret' => env('S3_SECRET'),
        ];
    }

    private static function encPath(string $bucket, string $key): string
    {
        return '/'.rawurlencode($bucket).'/'.implode('/', array_map('rawurlencode', explode('/', $key)));
    }

    private static function signingKey(array $c, string $date): string
    {
        $k = hash_hmac('sha256', $date, 'AWS4'.$c['secret'], true);
        $k = hash_hmac('sha256', $c['region'], $k, true);
        $k = hash_hmac('sha256', 's3', $k, true);

        return hash_hmac('sha256', 'aws4_request', $k, true);
    }

    /** Header-signed request (used for PUT). Returns [url, headers]. */
    private static function sign(string $method, string $key, string $payloadHash, array $extra): array
    {
        $c = self::conf();
        $now = gmdate('Ymd\THis\Z');
        $date = substr($now, 0, 8);
        $path = self::encPath($c['bucket'], $key);
        $hdrs = ['host' => $c['host'], 'x-amz-content-sha256' => $payloadHash, 'x-amz-date' => $now];
        ksort($hdrs);
        $canonHeaders = '';
        foreach ($hdrs as $k => $v) {
            $canonHeaders .= $k.':'.trim($v)."\n";
        }
        $signedHeaders = implode(';', array_keys($hdrs));
        $canonical = implode("\n", [$method, $path, '', $canonHeaders, $signedHeaders, $payloadHash]);
        $scope = "$date/{$c['region']}/s3/aws4_request";
        $sts = implode("\n", ['AWS4-HMAC-SHA256', $now, $scope, hash('sha256', $canonical)]);
        $sig = hash_hmac('sha256', $sts, self::signingKey($c, $date));
        $auth = "AWS4-HMAC-SHA256 Credential={$c['key']}/$scope, SignedHeaders=$signedHeaders, Signature=$sig";

        return [
            $c['scheme'].'://'.$c['host'].$path,
            ['x-amz-content-sha256' => $payloadHash, 'x-amz-date' => $now, 'Authorization' => $auth],
        ];
    }

    public static function presign(string $key, int $expires): string
    {
        $c = self::conf();
        $now = gmdate('Ymd\THis\Z');
        $date = substr($now, 0, 8);
        $path = self::encPath($c['bucket'], $key);
        $scope = "$date/{$c['region']}/s3/aws4_request";
        $q = [
            'X-Amz-Algorithm' => 'AWS4-HMAC-SHA256',
            'X-Amz-Credential' => $c['key'].'/'.$scope,
            'X-Amz-Date' => $now,
            'X-Amz-Expires' => (string) $expires,
            'X-Amz-SignedHeaders' => 'host',
        ];
        ksort($q);
        $qs = http_build_query($q, '', '&', PHP_QUERY_RFC3986);
        $canonical = implode("\n", ['GET', $path, $qs, 'host:'.$c['host']."\n", 'host', 'UNSIGNED-PAYLOAD']);
        $sts = implode("\n", ['AWS4-HMAC-SHA256', $now, $scope, hash('sha256', $canonical)]);
        $sig = hash_hmac('sha256', $sts, self::signingKey($c, $date));

        return $c['scheme'].'://'.$c['host'].$path.'?'.$qs.'&X-Amz-Signature='.$sig;
    }
}
