<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

/**
 * Payments/subscriptions scaffold. DISABLED by default: no provider is connected
 * and nothing is charged. Set PAYMENTS_ENABLED=true and implement a provider
 * (Stripe/Paymob/Fawry) in checkout() to turn it on.
 */
class PaymentController extends Controller
{
    private const PLANS = [
        ['id' => 'basic', 'name' => 'أساسي', 'price' => 0, 'currency' => 'EGP', 'interval' => 'month'],
        ['id' => 'pro', 'name' => 'متقدم', 'price' => 199, 'currency' => 'EGP', 'interval' => 'month'],
    ];

    public function plans()
    {
        return response()->json(['success' => true, 'data' => ['enabled' => (bool) env('PAYMENTS_ENABLED', false), 'plans' => self::PLANS]]);
    }

    public function checkout(Request $r)
    {
        if (!env('PAYMENTS_ENABLED', false)) {
            return response()->json(['success' => false, 'message' => 'الدفع غير مفعل حالياً'], 503);
        }
        return response()->json(['success' => false, 'message' => 'لم يتم ربط مزود دفع بعد'], 501);
    }
}
