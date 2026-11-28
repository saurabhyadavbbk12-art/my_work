import Razorpay from 'razorpay';

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  };
}

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method Not Allowed' });
  }

  try {
    const body = event.isBase64Encoded
      ? Buffer.from(event.body || '', 'base64').toString('utf8')
      : event.body || '';

    const { amount, currency, userId, packageName, itemType, items, itemTitle } = JSON.parse(body || '{}');
    const numericAmount = Number(amount);

    if (!amount || Number.isNaN(numericAmount) || numericAmount <= 0) {
      return jsonResponse(400, { error: 'Valid amount is required' });
    }
    if (!userId) {
      return jsonResponse(400, { error: 'userId is required for payment tracking' });
    }

    const normalizedType = String(itemType || '').trim().toLowerCase();
    const resolvedType =
      normalizedType === 'package' || normalizedType === 'subscription' || Boolean(packageName)
        ? 'package'
        : 'product';

    const notes = {
      userId,
      itemType: resolvedType,
    };

    if (resolvedType === 'package') {
      notes.packageName = packageName || 'Annual Repair Package';
    } else {
      const resolvedItems = items || itemTitle;
      if (resolvedItems) {
        notes.items = typeof resolvedItems === 'string' ? resolvedItems : JSON.stringify(resolvedItems);
      }
    }

    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });

    const options = {
      amount: Math.round(numericAmount * 100),
      currency: currency || 'INR',
      receipt: `receipt_${Date.now()}`,
      notes,
    };

    const order = await razorpay.orders.create(options);

    return jsonResponse(200, {
      id: order.id,
      amount: order.amount,
      currency: order.currency,
    });
  } catch (error) {
    console.error('Razorpay order creation failed:', error);
    return jsonResponse(500, { error: 'Order creation failed' });
  }
}