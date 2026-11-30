const ICE_SERVERS: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

export interface MicSignalPayload {
  type: 'offer' | 'answer' | 'ice' | 'stop';
  sender: string;
  target?: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

/**
 * Mengirimkan audio mikrofon dari HP Tamu ke Laptop Host via WebRTC
 */
export async function startGuestWirelessMic(
  userName: string,
  sendSignal: (payload: MicSignalPayload) => void
) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  const pc = new RTCPeerConnection(ICE_SERVERS);

  stream.getTracks().forEach((track) => {
    pc.addTrack(track, stream);
  });

  pc.onicecandidate = (event) => {
    if (event.candidate) {
      sendSignal({
        type: 'ice',
        sender: userName,
        target: 'HOST',
        candidate: event.candidate.toJSON(),
      });
    }
  };

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);

  sendSignal({
    type: 'offer',
    sender: userName,
    target: 'HOST',
    sdp: offer,
  });

  return {
    pc,
    stream,
    handleAnswer: async (sdp: RTCSessionDescriptionInit) => {
      if (pc.signalingState !== 'stable') {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      }
    },
    handleIce: async (candidate: RTCIceCandidateInit) => {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.error('Guest ICE error:', err);
      }
    },
    stop: () => {
      sendSignal({ type: 'stop', sender: userName, target: 'HOST' });
      stream.getTracks().forEach((t) => t.stop());
      pc.close();
    },
  };
}

/**
 * Menerima audio mikrofon di Laptop Host + menambahkan efek gema karaoke
 */
export async function createHostMicReceiver(
  guestName: string,
  offerSdp: RTCSessionDescriptionInit,
  sendSignal: (payload: MicSignalPayload) => void,
  onStreamReady: (stream: MediaStream, audioCtx: AudioContext, analyser: AnalyserNode) => void
) {
  const pc = new RTCPeerConnection(ICE_SERVERS);
  const audioEl = new Audio();
  audioEl.autoplay = true;

  let audioCtx: AudioContext | null = null;

  pc.onicecandidate = (event) => {
    if (event.candidate) {
      sendSignal({
        type: 'ice',
        sender: 'HOST',
        target: guestName,
        candidate: event.candidate.toJSON(),
      });
    }
  };

  pc.ontrack = (event) => {
    const remoteStream = event.streams[0];
    if (!remoteStream) return;

    // Pastikan browser memutar stream WebRTC
    audioEl.srcObject = remoteStream;
    audioEl.muted = true; // Output utama dialirkan lewat Web Audio API dengan efek reverb

    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    audioCtx = new AudioCtx();
    const source = audioCtx.createMediaStreamSource(remoteStream);

    // Gain utama suara vokal
    const dryGain = audioCtx.createGain();
    dryGain.gain.value = 1.25;

    // Efek Gema Karaoke (Reverb / Echo ringan)
    const delay = audioCtx.createDelay();
    delay.delayTime.value = 0.16;

    const feedback = audioCtx.createGain();
    feedback.gain.value = 0.25;

    const wetGain = audioCtx.createGain();
    wetGain.gain.value = 0.35;

    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 64;

    source.connect(dryGain);
    dryGain.connect(analyser);

    source.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wetGain);
    wetGain.connect(analyser);

    analyser.connect(audioCtx.destination);
    onStreamReady(remoteStream, audioCtx, analyser);
  };

  await pc.setRemoteDescription(new RTCSessionDescription(offerSdp));
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);

  sendSignal({
    type: 'answer',
    sender: 'HOST',
    target: guestName,
    sdp: answer,
  });

  return {
    pc,
    handleIce: async (candidate: RTCIceCandidateInit) => {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.error('Host ICE error:', err);
      }
    },
    close: () => {
      audioEl.srcObject = null;
      if (audioCtx && audioCtx.state !== 'closed') {
        audioCtx.close().catch(() => {});
      }
      pc.close();
    },
  };
}