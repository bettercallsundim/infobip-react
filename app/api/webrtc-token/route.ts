import { NextResponse } from 'next/server';
import https from 'https';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { identity, displayName } = body;

    if (!identity) {
      return NextResponse.json(
        { error: 'Identity is required' },
        { status: 400 }
      );
    }

    const apiKey = process.env.INFOBIP_API_KEY;
    const baseUrl = process.env.INFOBIP_BASE_URL;
    const appId = process.env.INFOBIP_APP_ID;

    if (!apiKey || !baseUrl ) {
      return NextResponse.json(
        { error: 'Server configuration error: Missing environment variables' },
        { status: 500 }
      );
    }

    // Clean up base URL if it ends with a slash
    const cleanBaseUrl = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
    const url = new URL(`${cleanBaseUrl}/webrtc/1/token`);

    const payload = JSON.stringify({
      identity: identity,
      // applicationId: appId,
      displayName: displayName || identity,
      capabilities: {
        appToPhone: true,
      },
      timeToLive: 3600,
    });

    const options = {
      hostname: url.hostname,
      path: url.pathname,
      method: 'POST',
      headers: {
        'Authorization': `App ${apiKey}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      },
      timeout: 10000
    };

    return new Promise((resolve) => {
      const req = https.request(options, (res) => {
        let data = '';

        res.on('data', (chunk) => {
          data += chunk;
        });

        res.on('end', () => {
          try {
            const responseData = data ? JSON.parse(data) : {};

            if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
              resolve(NextResponse.json({
                  success: true,
                  ...responseData,
                  fromNumber: process.env.INFOBIP_FROM_NUMBER ? process.env.INFOBIP_FROM_NUMBER.replace('+', '') : ''
              }));
            } else {
              console.error('Infobip WebRTC Token Error:', responseData);
              resolve(NextResponse.json(
                { error: 'Failed to generate token', details: responseData },
                { status: res.statusCode || 500 }
              ));
            }
          } catch (e) {
            console.error('Error parsing response:', e);
             resolve(NextResponse.json(
                { error: 'Failed to parse API response' },
                { status: 500 }
              ));
          }
        });
      });

      req.on('error', (e) => {
        console.error('Infobip Request Error:', e);
        resolve(NextResponse.json(
          { error: 'Failed to connect to Infobip API', details: e.message },
          { status: 500 }
        ));
      });

      req.on('timeout', () => {
        req.destroy();
        resolve(NextResponse.json(
          { error: 'Connection to Infobip API timed out' },
          { status: 504 }
        ));
      });

      req.write(payload);
      req.end();
    });

  } catch (error) {
    console.error('Internal Server Error:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
