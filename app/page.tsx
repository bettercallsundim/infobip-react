'use client';

import { useState, useRef, useEffect } from 'react';

export default function Home() {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [callStatus, setCallStatus] = useState<string>('');

  const infobipRTCRef = useRef<any>(null);
  const activeCallRef = useRef<any>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    // Cleanup on unmount
    return () => {
      if (activeCallRef.current) {
        activeCallRef.current.hangup();
      }
    };
  }, []);

  const handleApiCall = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const res = await fetch('/api/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to initiate call');
      }

      setMessage({ type: 'success', text: 'API Call initiated successfully!' });
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleInAppCall = async () => {
    if (!phoneNumber) {
      setMessage({ type: 'error', text: 'Phone number is required' });
      return;
    }

    setLoading(true);
    setMessage(null);
    setCallStatus('Initializing...');

    try {
      // 1. Get Token
      const tokenRes = await fetch('/api/webrtc-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identity: `user_${Math.floor(Math.random() * 1000)}`,
          displayName: 'NextJS User'
        }),
      });

      const tokenData = await tokenRes.json();
      if (!tokenRes.ok) throw new Error(tokenData.error || 'Failed to get token');

      // 2. Initialize SDK (Dynamic Import)
      // Note: The library might export 'createInfobipRtc' or be a default export.
      // Adjusting based on common patterns if named export fails.
      const module = await import('infobip-rtc');
      const { createInfobipRtc, PhoneCallOptions } = module;

      if (!infobipRTCRef.current) {
         // Use factory method if available, or constructor if default
         if (createInfobipRtc) {
             infobipRTCRef.current = createInfobipRtc(tokenData.token, { debug: true });
         } else if (module.default) {
             // @ts-ignore - Handling potential type mismatch for default export
             infobipRTCRef.current = new module.default(tokenData.token, { debug: true });
         }
      }

      // 3. Connect to Infobip Cloud
      setCallStatus('Connecting...');
      infobipRTCRef.current.connect();

      // 4. Wait for connection
      await new Promise<void>((resolve, reject) => {
        const onConnected = (event: any) => {
          console.log('Connected to Infobip Cloud', event);
          setCallStatus('Connected');
          resolve();
        };

        // Handle connection errors if any (though SDK might emit 'error' globally)
        // For simplicity, we assume connection succeeds if no error thrown immediately
        infobipRTCRef.current.on('connected', onConnected);
      });

      // 5. Make Call
      setCallStatus('Calling...');
      // We need to pass the 'from' number. Since it's in env vars on server,
      // we should ideally fetch it or pass it. For now, let's try passing it if we have it,
      // or rely on the user inputting it if we change the UI.
      // But wait, the user provided 'INFOBIP_FROM_NUMBER' in env.
      // We need to expose it to the client or fetch it.
      // Let's fetch it from the token endpoint or a config endpoint.
      // Actually, let's just fetch it from a new lightweight endpoint or include it in the token response.
      // Let's assume we update the token endpoint to return it.

      // Sanitize phone number: remove '+' if present
      const sanitizedPhoneNumber = phoneNumber.replace('+', '');

      let callOptions;
      if (PhoneCallOptions && tokenData.fromNumber) {
          console.log('Building PhoneCallOptions with from:', tokenData.fromNumber);
          callOptions = PhoneCallOptions.builder()
            .setFrom(tokenData.fromNumber)
            .build();
      } else {
          console.warn('PhoneCallOptions or fromNumber missing', { PhoneCallOptions: !!PhoneCallOptions, fromNumber: tokenData.fromNumber });
      }

      const call = infobipRTCRef.current.callPhone(sanitizedPhoneNumber, callOptions);
      activeCallRef.current = call;

      // 6. Event Listeners
      call.on('established', (event: any) => {
        setCallStatus('Call Established');
        console.log('Call established', event);
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = event.remoteStream;
          remoteAudioRef.current.play();
        }
      });

      call.on('hangup', (event: any) => {
        setCallStatus('Call Ended');
        console.log('Call hung up', event);
        setLoading(false);
      });

      call.on('error', (event: any) => {
        setCallStatus('Call Error');
        console.error('Call error', event);
        setMessage({ type: 'error', text: 'Call failed: ' + JSON.stringify(event) });
        setLoading(false);
      });

    } catch (err: any) {
      console.error(err);
      setMessage({ type: 'error', text: err.message });
      setCallStatus('');
      setLoading(false);
    }
  };

  const handleHangup = () => {
    if (activeCallRef.current) {
      activeCallRef.current.hangup();
      setCallStatus('Call Ended');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-900 text-white p-4">
      <div className="max-w-md w-full bg-gray-800 rounded-xl shadow-2xl overflow-hidden p-8">
        <h1 className="text-3xl font-bold text-center mb-8 bg-gradient-to-r from-orange-500 to-red-500 bg-clip-text text-transparent">
          Infobip Voice Call
        </h1>

        <div className="space-y-6">
          <div>
            <label htmlFor="phoneNumber" className="block text-sm font-medium text-gray-400 mb-2">
              Phone Number
            </label>
            <input
              id="phoneNumber"
              type="tel"
              placeholder="e.g., 41792036727"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent outline-none transition-all text-white placeholder-gray-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <button
              onClick={handleApiCall}
              disabled={loading}
              className={`w-full py-3 px-4 rounded-lg font-semibold text-white transition-all transform hover:scale-[1.02] active:scale-[0.98] ${
                loading ? 'bg-gray-600 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 shadow-lg'
              }`}
            >
              API Call (PSTN)
            </button>

            {callStatus === 'Call Established' || callStatus === 'Calling...' ? (
               <button
                onClick={handleHangup}
                className="w-full py-3 px-4 rounded-lg font-semibold text-white bg-red-600 hover:bg-red-700 shadow-lg transition-all transform hover:scale-[1.02] active:scale-[0.98]"
              >
                Hang Up
              </button>
            ) : (
              <button
                onClick={handleInAppCall}
                disabled={loading}
                className={`w-full py-3 px-4 rounded-lg font-semibold text-white transition-all transform hover:scale-[1.02] active:scale-[0.98] ${
                  loading ? 'bg-gray-600 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700 shadow-lg'
                }`}
              >
                In-App Call
              </button>
            )}
          </div>
        </div>

        {callStatus && (
          <div className="mt-6 text-center">
            <span className="inline-block px-3 py-1 rounded-full bg-gray-700 text-sm font-mono text-orange-400">
              Status: {callStatus}
            </span>
          </div>
        )}

        {message && (
          <div
            className={`mt-6 p-4 rounded-lg text-sm font-medium text-center animate-fade-in ${
              message.type === 'success'
                ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                : 'bg-red-500/20 text-red-400 border border-red-500/30'
            }`}
          >
            {message.text}
          </div>
        )}

        <audio ref={remoteAudioRef} autoPlay />
      </div>
    </div>
  );
}
