import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff } from 'lucide-react';
import {
  useGetConsultationCall, useGetPlatform, useJoinConsultationCall, useSetCallRecordingConsent,
  useUpdateCallRecordingLanguage,
  getGetConsultationCallQueryKey, type Consultation,
} from '@workspace/api-client-react';
import type { Room, RemoteTrack } from 'livekit-client';
import { Link } from 'wouter';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { errMsg, fmtDateTime } from '@/lib/format';

function stopRoom(room: Room) {
  room.localParticipant.trackPublications.forEach((publication) => publication.track?.stop());
  void room.disconnect(true);
}

function mediaDeviceError(error: unknown, device: 'microphone' | 'camera'): string {
  const name = (error as { name?: string } | null)?.name;
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return device === 'camera'
      ? 'No camera was found. The call will continue with microphone audio only.'
      : 'No microphone was found. Connect or enable a microphone, then try again.';
  }
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return device === 'camera'
      ? 'Camera permission was denied. The call will continue with microphone audio only; allow camera access if you want video.'
      : 'Microphone permission was denied. Allow microphone access in your browser, then try again.';
  }
  return device === 'camera'
    ? 'The camera could not start. Check that it is connected, allowed in browser settings, and not in use by another app. The call will continue with microphone audio only.'
    : 'The microphone could not start. Check that it is connected, allowed in browser settings, and not in use by another app.';
}

export function ConsultationCall({ consultation, asLawyer }: { consultation: Consultation; asLawyer: boolean }) {
  const c = consultation;
  const availability = useGetConsultationCall(c.id, {
    query: { queryKey: getGetConsultationCallQueryKey(c.id), refetchInterval: 5000 },
  });
  const platform = useGetPlatform({
    query: { refetchInterval: 30_000, refetchIntervalInBackground: false },
  });
  const join = useJoinConsultationCall();
  const recordingConsentMutation = useSetCallRecordingConsent();
  const languageMutation = useUpdateCallRecordingLanguage();
  const roomRef = useRef<Room | null>(null);
  const audioRef = useRef<HTMLDivElement>(null);
  const localVideoRef = useRef<HTMLDivElement>(null);
  const remoteVideoRef = useRef<HTMLDivElement>(null);
  const generation = useRef(0);
  const recordingChoiceTouched = useRef(false);
  const announcedParticipants = useRef(new Set<string>());
  const { toast } = useToast();
  const [consent, setConsent] = useState(false);
  const [recordingDisclosureAcknowledged, setRecordingDisclosureAcknowledged] = useState(false);
  const [recordingChoice, setRecordingChoice] = useState<'record' | 'unrecorded'>('unrecorded');
  const [recordingLanguageCode, setRecordingLanguageCode] = useState('auto');
  const [state, setState] = useState('Not connected');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [connected, setConnected] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [cameraUnavailable, setCameraUnavailable] = useState(false);
  const recordingChoiceBlocked = recordingChoice === 'record' &&
    availability.data?.recordingConsentEnabled === true &&
    (availability.data.otherRecordingConsent !== true && availability.data.myRecordingConsent === true ||
      platform.data?.dictationEnabled === false);
  const announceParticipant = (identity: string) => {
    if (!identity || announcedParticipants.current.has(identity)) return;
    announcedParticipants.current.add(identity);
    toast({ title: `${asLawyer ? 'Client' : 'Your lawyer'} joined the call` });
  };
  const leave = () => {
    generation.current++;
    if (roomRef.current) stopRoom(roomRef.current);
    roomRef.current = null;
    announcedParticipants.current.clear();
    audioRef.current?.replaceChildren();
    localVideoRef.current?.replaceChildren();
    remoteVideoRef.current?.replaceChildren();
    setConnected(false);
    setBusy(false);
    setMuted(false);
    setCameraEnabled(true);
    setCameraUnavailable(false);
    setConsent(false);
    setRecordingDisclosureAcknowledged(false);
    setState('Not connected');
  };
  useEffect(() => () => {
    generation.current++;
    if (roomRef.current) stopRoom(roomRef.current);
  }, []);
  useEffect(() => {
    if (roomRef.current && (availability.isError || (availability.data && !availability.data.canJoin))) leave();
  }, [availability.data?.canJoin, availability.isError]);
  useEffect(() => {
    if (!recordingChoiceTouched.current && availability.data?.myRecordingConsent != null)
      setRecordingChoice(availability.data.myRecordingConsent ? 'record' : 'unrecorded');
  }, [availability.data?.myRecordingConsent]);
  useEffect(() => {
    setRecordingLanguageCode(availability.data?.recordingLanguageCode ?? 'auto');
  }, [availability.data?.recordingLanguageCode]);
  useEffect(() => {
    const time = Math.max(0, new Date(c.endsAt).getTime() - Date.now());
    if (time > 2_147_483_647) return;
    const timer = setTimeout(() => { if (roomRef.current) leave(); }, time);
    return () => clearTimeout(timer);
  }, [c.endsAt]);

  const start = async () => {
    if (!consent || !recordingDisclosureAcknowledged || busy || connected) return;
    const attempt = ++generation.current;
    setError(''); setBusy(true); setState('Requesting call access…');
    let createdRoom: Room | null = null;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser does not support secure microphone access.');
      if (availability.data?.recordingConsentEnabled) {
        const choice = await recordingConsentMutation.mutateAsync({
          id: c.id, data: { consent: recordingChoice === 'record' },
        });
        await availability.refetch();
        if (recordingChoice === 'record' && choice.mode === 'pending' && choice.otherConsent !== true) {
          setState('Your choice is saved. Waiting for the other participant; choose unrecorded to join now.');
          return;
        }
        if (recordingChoice === 'record' && choice.mode === 'unrecorded') {
          setRecordingChoice('unrecorded');
          setState('This consultation will continue unrecorded. Choose Join unrecorded to continue.');
          return;
        }
      }
      const access = await join.mutateAsync({ id: c.id, data: { microphoneConsent: true, recordingDisclosureAcknowledged: true } });
      if (attempt !== generation.current) return;
      const { Room: LiveKitRoom, RoomEvent } = await import('livekit-client');
      if (attempt !== generation.current) return;
      setState('Connecting to LiveKit…');
      const room = new LiveKitRoom({
        adaptiveStream: true, dynacast: true,
        audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
        videoCaptureDefaults: { resolution: { width: 640, height: 480, frameRate: 24 } },
      });
      createdRoom = room;
      roomRef.current = room;
      const attach = (track: RemoteTrack) => {
        if (track.kind === 'audio') {
          const audio = track.attach();
          audioRef.current?.appendChild(audio);
          void audio.play().catch(() => setError('Audio playback was blocked. Tap Enable speaker audio.'));
          return;
        }
        if (track.kind === 'video') {
          const video = track.attach() as HTMLVideoElement;
          video.autoplay = true;
          video.playsInline = true;
          video.className = 'h-full w-full object-cover';
          remoteVideoRef.current?.replaceChildren(video);
        }
      };
      const attachLocalVideo = () => {
        room.localParticipant.videoTrackPublications.forEach(({ track }) => {
          if (!track) return;
          track.detach().forEach((element) => element.remove());
          const video = track.attach() as HTMLVideoElement;
          video.autoplay = true;
          video.playsInline = true;
          video.muted = true;
          video.className = 'h-full w-full scale-x-[-1] object-cover';
          localVideoRef.current?.replaceChildren(video);
        });
      };
      const detach = (track: RemoteTrack) => {
        track.detach().forEach((element: HTMLMediaElement) => element.remove());
      };
      room.on(RoomEvent.TrackSubscribed, attach);
      room.on(RoomEvent.TrackUnsubscribed, detach);
      room.on(RoomEvent.LocalTrackPublished, attachLocalVideo);
      room.on(RoomEvent.ParticipantConnected, (participant) => {
        announceParticipant(participant.identity);
        setState('Connected — both participants have joined');
      });
      room.on(RoomEvent.ParticipantDisconnected, (participant) => {
        announcedParticipants.current.delete(participant.identity);
        setState('Connected — waiting for the other participant');
      });
      room.on(RoomEvent.Reconnecting, () => setState('Connection interrupted — reconnecting…'));
      room.on(RoomEvent.Reconnected, () => setState(room.remoteParticipants.size ? 'Connected — both participants have joined' : 'Connected — waiting for the other participant'));
      const checkRecording = (recording: boolean) => {
        if (!recording) return;
        if (access.recordingEnabled) {
          setState('Audio-only recording is active with both participants’ consent.');
          return;
        }
        setError('Unexpected recording was detected. The call is being stopped.');
        void recordingConsentMutation.mutateAsync({ id: c.id, data: { consent: false, stopCall: true } })
          .catch(() => setError('Unexpected recording was detected. The provider is retrying room closure.'));
        leave();
      };
      room.on(RoomEvent.RecordingStatusChanged, checkRecording);
      room.on(RoomEvent.Disconnected, () => {
        room.localParticipant.trackPublications.forEach((p) => p.track?.stop());
        if (roomRef.current === room) {
          roomRef.current = null;
          announcedParticipants.current.clear();
          audioRef.current?.replaceChildren();
          localVideoRef.current?.replaceChildren();
          remoteVideoRef.current?.replaceChildren();
          setConnected(false); setMuted(false); setCameraEnabled(true); setCameraUnavailable(false); setConsent(false); setRecordingDisclosureAcknowledged(false);
          setState('Disconnected');
        }
      });
      await room.connect(access.serverUrl, access.token);
      if (attempt !== generation.current) { stopRoom(room); return; }
      checkRecording(room.isRecording);
      if (attempt !== generation.current) return;
      try {
        await room.localParticipant.setMicrophoneEnabled(true);
      } catch (error) {
        throw new Error(mediaDeviceError(error, 'microphone'));
      }
      if (attempt !== generation.current) { stopRoom(room); return; }
      try {
        await room.localParticipant.setCameraEnabled(true);
      } catch (error) {
        setCameraEnabled(false);
        setCameraUnavailable(true);
        setError(mediaDeviceError(error, 'camera'));
      }
      if (attempt !== generation.current) { stopRoom(room); return; }
      attachLocalVideo();
      setConnected(true);
      room.remoteParticipants.forEach((participant) => announceParticipant(participant.identity));
      setState(room.remoteParticipants.size ? 'Connected — both participants have joined' : 'Connected — waiting for the other participant');
    } catch (e) {
      if (createdRoom) stopRoom(createdRoom);
      if (attempt === generation.current) {
        const message = errMsg(e);
        if (recordingChoice === 'record' && message.toLowerCase().includes('elevenlabs transcription is unavailable')) {
          recordingChoiceTouched.current = true;
          setRecordingChoice('unrecorded');
          setError('ElevenLabs transcription is unavailable, so this call was not recorded. The call can still continue without recording: review the selected option and press “Join or rejoin unrecorded call”.');
          setState('Recording unavailable — choose unrecorded to join');
        } else {
          setError(message);
          setState('Not connected');
        }
      }
    } finally { if (attempt === generation.current) setBusy(false); }
  };
  const stopRecording = async () => {
    setBusy(true);
    let message = 'Recording consent withdrawn. The call was ended and future joins will be unrecorded.';
    try {
      await recordingConsentMutation.mutateAsync({ id: c.id, data: { consent: false } });
    } catch (e) {
      message = `The call was disconnected, but room closure is still being retried: ${errMsg(e)}`;
    } finally {
      leave();
      setError(message);
      await availability.refetch();
    }
  };
  const speaker = async () => {
    try {
      await roomRef.current?.startAudio();
      await Promise.all(Array.from(audioRef.current?.querySelectorAll('audio') || []).map((audio) => audio.play()));
      setError('');
    } catch { setError('Audio playback is still blocked. Check browser audio permissions.'); }
  };
  const changeRecordingLanguage = async (languageCode: string) => {
    const previous = recordingLanguageCode;
    setRecordingLanguageCode(languageCode);
    try {
      await languageMutation.mutateAsync({ id: c.id, data: { languageCode } });
      await availability.refetch();
    } catch (e) {
      setRecordingLanguageCode(previous);
      setError(errMsg(e));
    }
  };
  return <section className="mt-6 space-y-4 rounded-3xl border bg-card p-5" data-testid="consultation-call">
    <h2 className="font-display text-xl font-semibold">Private video consultation</h2>
    <p className="text-sm text-muted-foreground">Only you and the assigned consultation participant can join. Calls open 10 minutes before the appointment and the join window ends at {fmtDateTime(c.endsAt)} IST. If either person disconnects early, the consultation remains booked and both participants can rejoin before that time. Disconnecting does not mark it complete; the assigned lawyer can mark it complete here, which closes call access. {availability.data?.recordingConsentEnabled ? 'Recording is optional and starts only if both participants opt in. LiveKit exports audio tracks only; camera video is not recorded. If either declines or withdraws, the call is stopped and any rejoin is unrecorded.' : 'Recording is disabled; the app does not save call audio or video.'}</p>
    <p role="status" data-testid="call-status">{state}</p>
    {availability.isLoading && <p className="text-sm">Checking call availability…</p>}
    {availability.isError && <p role="alert" className="text-sm text-destructive">{errMsg(availability.error)}</p>}
    {availability.data && !availability.data.canJoin && <p className="text-sm" data-testid="call-unavailable">{availability.data.reason}</p>}
    <div className={connected ? 'grid w-full gap-3 sm:grid-cols-2' : 'hidden'} data-testid="call-video-tiles">
      <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-950">
        <div ref={localVideoRef} className="h-full w-full" data-testid="local-video" />
        {!cameraEnabled && <span className="absolute inset-0 flex items-center justify-center bg-slate-900 px-4 text-center text-sm text-white">{cameraUnavailable ? 'Camera unavailable — call continuing with microphone audio only' : 'Your camera is off'}</span>}
        <span className="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-1 text-xs text-white">You</span>
      </div>
      <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-950">
        <div ref={remoteVideoRef} className="h-full w-full" data-testid="remote-video" />
        <span className="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-1 text-xs text-white">{asLawyer ? 'Client' : 'Assigned lawyer'}</span>
      </div>
    </div>
    {availability.data?.recordingConsentEnabled && <>
       <p className="text-sm" data-testid="recording-consent-disclosure">If both participants opt in, LiveKit exports separate audio tracks to the app’s private storage; camera video is not recorded. The audio is sent to ElevenLabs for transcription after the room ends. The assigned lawyer can correct the private transcript before choosing a template for a DeepSeek draft. Temporary audio is deleted after transcription succeeds, after three failed attempts, or when the 24-hour retention limit is reached. Nothing is sent to the client until the lawyer reviews and publishes it. If either participant declines or withdraws, the call ends and any rejoin is unrecorded. <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-4" data-testid={`link-recording-privacy-${c.id}`}>Read the Privacy Policy</Link>.</p>
      {availability.data.recordingMode === 'unrecorded' && <p role="status" className="text-sm" data-testid="recording-locked-off">This consultation is locked to an unrecorded call because a participant declined or withdrew consent.</p>}
      {asLawyer && availability.data.recordingLanguageEditable && (
        <label className="block max-w-sm space-y-1 text-sm">
          <span>Conversation language for transcription</span>
          <select
            value={recordingLanguageCode}
            disabled={languageMutation.isPending}
            onChange={(e) => void changeRecordingLanguage(e.target.value)}
            className="w-full rounded-xl border bg-background px-3 py-2"
            data-testid="select-call-recording-language"
          >
            <option value="auto">Auto-detect</option>
            {availability.data.recordingLanguageOptions.map((language) => (
              <option key={language.code} value={language.code}>{language.nativeName}</option>
            ))}
          </select>
          <span className="block text-xs text-muted-foreground">English and Marathi switches can be included alongside the selected language when supported; review the transcript for errors.</span>
        </label>
      )}
    </>}
    {!connected && <>
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={consent} disabled={busy} onChange={(e) => setConsent(e.target.checked)} data-testid="consent-media" />I consent to microphone and camera access and transmission of my audio and video to the other participant through LiveKit Cloud for this call.</label>
      {availability.data?.recordingConsentEnabled ? (
        <>
          <label className="flex items-start gap-3 text-sm"><input type="radio" name={`recording-choice-${c.id}`} checked={recordingChoice === 'record'} disabled={busy || availability.data.recordingMode === 'unrecorded' || platform.data?.dictationEnabled === false} onChange={() => { recordingChoiceTouched.current = true; setRecordingChoice('record'); }} data-testid="consent-record-call" />I agree to record this consultation for a private transcript that the assigned lawyer may use to prepare a reviewed document draft.</label>
          {platform.data?.dictationEnabled === false && <p role="status" className="text-sm text-amber-800" data-testid="recording-transcription-unavailable">ElevenLabs transcription is currently unavailable, so the recorded-call option cannot start. Choose “Join without recording” to continue with video and microphone audio, without saving a recording or creating a transcript.</p>}
          <label className="flex items-start gap-3 text-sm"><input type="radio" name={`recording-choice-${c.id}`} checked={recordingChoice === 'unrecorded'} disabled={busy} onChange={() => { recordingChoiceTouched.current = true; setRecordingChoice('unrecorded'); }} data-testid="decline-recording" />Join without recording.</label>
          {recordingChoice === 'record' && availability.data.otherRecordingConsent !== true && availability.data.recordingMode === 'pending' && <p className="text-sm text-muted-foreground">Your consent is saved. The other participant must also opt in before a recorded room can be created.</p>}
          <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={recordingDisclosureAcknowledged} disabled={busy} onChange={(e) => setRecordingDisclosureAcknowledged(e.target.checked)} data-testid="consent-recording-disclosure" />I have read the recording disclosure and understand that choosing “Join without recording” is allowed.</label>
        </>
      ) : (
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={recordingDisclosureAcknowledged} disabled={busy} onChange={(e) => setRecordingDisclosureAcknowledged(e.target.checked)} data-testid="consent-no-recording" />I understand this video call is not recorded by the app. I will not record the other participant without their explicit consent.</label>
      )}
      <Button onClick={start} disabled={!availability.data?.canJoin || !consent || !recordingDisclosureAcknowledged || busy || recordingChoiceBlocked} data-testid="button-join-call">{busy ? 'Connecting…' : recordingChoice === 'record' && availability.data?.recordingConsentEnabled ? 'Join recorded call' : 'Join or rejoin unrecorded call'}</Button>
      {busy && <Button variant="outline" className="ml-2" onClick={leave}>Cancel connection</Button>}
    </>}
    {connected && <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={async () => {
        const next = !muted;
        try {
          await roomRef.current?.localParticipant.setMicrophoneEnabled(!next);
          setMuted(next);
        } catch { setError('The microphone could not be changed. Check browser permissions.'); }
      }} data-testid="button-mute-call">{muted ? 'Unmute microphone' : 'Mute microphone'}</Button>
      <Button variant="outline" onClick={async () => {
        const next = !cameraEnabled;
        try {
          await roomRef.current?.localParticipant.setCameraEnabled(next);
          setCameraEnabled(next);
          if (next) {
            setCameraUnavailable(false);
            setError('');
          }
        } catch (error) {
          if (next) {
            setCameraEnabled(false);
            setCameraUnavailable(true);
          }
          setError(next ? mediaDeviceError(error, 'camera') : 'The camera could not be turned off. The call remains connected.');
        }
      }} data-testid="button-toggle-camera">{cameraEnabled ? <><CameraOff className="mr-2 h-4 w-4" />Turn camera off</> : <><Camera className="mr-2 h-4 w-4" />Turn camera on</>}</Button>
      <Button variant="outline" onClick={speaker}>Enable speaker audio</Button>
      {availability.data?.recordingEnabled && <Button variant="destructive" onClick={stopRecording} disabled={busy} data-testid="button-stop-recording">Withdraw consent and end call</Button>}
      <Button variant="destructive" onClick={leave} data-testid="button-leave-call">Leave call</Button>
    </div>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div ref={audioRef} className="hidden" />
  </section>;
}
