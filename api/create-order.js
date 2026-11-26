import Razorpay from 'razorpay';

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  };
}

export async function handler(event) {
  // Netlify में मेथड event.httpMethod से आता है
  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method Not Allowed' });
  }

  try {
    // Netlify में बॉडी event.body में स्ट्रिंग के रूप में आती है
    const body = event.isBase64Encoded
      ? Buffer.from(event.body || '', 'base64').toString('utf8')
      : event.body || '';

    const { amount, currency, userId, packageName, itemType } = JSON.parse(body || '{}');
    const numericAmount = Number(amount);

    // वैलिडेशन
    if (!amount || Number.isNaN(numericAmount) || numericAmount <= 0) {
      return jsonResponse(400, { error: 'Valid amount is required' });
    }
    if (!userId) {
      return jsonResponse(400, { error: 'userId is required for payment tracking' });
    }

    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });

    const options = {
      amount: Math.round(numericAmount * 100),
      currency: currency || 'INR',
      receipt: `receipt_${Date.now()}`,
      notes: {
        userId,
        packageName: packageName || 'Annual Repair Package',
        itemType: itemType || 'package',
      },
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