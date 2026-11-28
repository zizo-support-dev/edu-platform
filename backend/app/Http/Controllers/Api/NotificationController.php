<?php

namespace App\Http\Controllers\Api;

use App\Models\AppNotification;
use Illuminate\Http\Request;

class NotificationController extends ApiController
{
    public function index(Request $request)
    {
        $q = AppNotification::where('user_id', $request->user()->id)->latest('id');
        $items = $q->limit(50)->get()->map->toApi();
        $unread = AppNotification::where('user_id', $request->user()->id)->whereNull('read_at')->count();

        return $this->ok(['items' => $items, 'unread' => $unread]);
    }

    public function read(Request $request, AppNotification $notification)
    {
        if ($notification->user_id !== $request->user()->id) {
            return $this->fail('غير مسموح', 403);
        }
        $notification->update(['read_at' => $notification->read_at ?? now()]);

        return $this->ok(null);
    }

    public function readAll(Request $request)
    {
        AppNotification::where('user_id', $request->user()->id)->whereNull('read_at')->update(['read_at' => now()]);

        return $this->ok(null, 'تم');
    }
}
