import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Consultation } from '@workspace/api-client-react';
import { ConsultationCall } from '@/components/consultation-call';

const mocks = vi.hoisted(() => ({
  rooms: [] as Array<{ emit: (event: string, participant: { identity: string }) => void }>,
  initialRemote: null as { identity: string } | null,
  toast: vi.fn(),
  join: vi.fn(),
}));

vi.mock('@workspace/api-client-react', () => ({
  useGetConsultationCall: () => ({
    data: { canJoin: true, recordingConsentEnabled: false },
    isError: false,
    isLoading: false,
    refetch: vi.fn(),
  }),
  useJoinConsultationCall: () => ({ mutateAsync: mocks.join }),
  useSetCallRecordingConsent: () => ({ mutateAsync: vi.fn() }),
  useUpdateCallRecordingLanguage: () => ({ mutateAsync: vi.fn() }),
  getGetConsultationCallQueryKey: (id: string) => ['consultation-call', id],
}));

vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ toast: mocks.toast }),
}));

vi.mock('livekit-client', () => {
  const RoomEvent = {
    TrackSubscribed: 'trackSubscribed',
    TrackUnsubscribed: 'trackUnsubscribed',
    LocalTrackPublished: 'localTrackPublished',
    ParticipantConnected: 'participantConnected',
    ParticipantDisconnected: 'participantDisconnected',
    Reconnecting: 'reconnecting',
    Reconnected: 'reconnected',
    RecordingStatusChanged: 'recordingStatusChanged',
    Disconnected: 'disconnected',
  };

  class FakeRoom {
    listeners = new Map<string, (participant: { identity: string }) => void>();
    remoteParticipants = new Map<string, { identity: string }>();
    localParticipant = {
      trackPublications: [],
      videoTrackPublications: [],
      setMicrophoneEnabled: vi.fn(async () => {}),
      setCameraEnabled: vi.fn(async () => {}),
    };
    isRecording = false;

    constructor() {
      mocks.rooms.push(this);
    }

    on(event: string, listener: (participant: { identity: string }) => void) {
      this.listeners.set(event, listener);
      return this;
    }

    emit(event: string, participant: { identity: string }) {
      if (event === RoomEvent.ParticipantConnected) this.remoteParticipants.set(participant.identity, participant);
      if (event === RoomEvent.ParticipantDisconnected) this.remoteParticipants.delete(participant.identity);
      this.listeners.get(event)?.(participant);
    }

    async connect() {
      if (mocks.initialRemote) this.remoteParticipants.set(mocks.initialRemote.identity, mocks.initialRemote);
    }

    async disconnect() {}
  }

  return { Room: FakeRoom, RoomEvent };
});

const mediaDevicesDescriptor = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices');

beforeEach(() => {
  mocks.rooms.length = 0;
  mocks.initialRemote = null;
  mocks.toast.mockClear();
  mocks.join.mockReset().mockResolvedValue({
    serverUrl: 'wss://livekit.example.invalid',
    token: 'synthetic-token',
    recordingEnabled: false,
  });
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: vi.fn() },
  });
});

afterEach(() => {
  cleanup();
  if (mediaDevicesDescriptor) Object.defineProperty(navigator, 'mediaDevices', mediaDevicesDescriptor);
  else delete (navigator as Navigator & { mediaDevices?: MediaDevices }).mediaDevices;
});

function consultation(): Consultation {
  const startsAt = new Date(Date.now() + 60_000).toISOString();
  return {
    id: 'synthetic-call',
    userId: 'synthetic-client',
    clientName: 'Synthetic Client',
    lawyerId: 'synthetic-lawyer',
    lawyerName: 'Synthetic Lawyer',
    lawyerAvatar: '',
    topic: 'Synthetic consultation',
    notes: '',
    mode: 'video',
    package: 'consultation_only',
    status: 'booked',
    paymentStatus: 'paid',
    startsAt,
    endsAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    fee: 1000,
    transcript: '',
    callRecordingLanguageCode: '',
    demo: false,
    createdAt: new Date().toISOString(),
  };
}

async function joinCall(asLawyer: boolean) {
  render(<ConsultationCall consultation={consultation()} asLawyer={asLawyer} />);
  fireEvent.click(screen.getByTestId('consent-media'));
  fireEvent.click(screen.getByTestId('consent-no-recording'));
  fireEvent.click(screen.getByTestId('button-join-call'));
  await waitFor(() => expect(screen.getByTestId('call-status').textContent).toContain('Connected'));
}

it('notifies the lawyer when the client joins after them', async () => {
  await joinCall(true);

  act(() => mocks.rooms[0].emit('participantConnected', { identity: 'synthetic-client' }));

  expect(mocks.toast).toHaveBeenCalledWith({ title: 'Client joined the call' });
});

it('notifies a client when their lawyer was already in the room', async () => {
  mocks.initialRemote = { identity: 'synthetic-lawyer' };

  await joinCall(false);

  expect(mocks.toast).toHaveBeenCalledWith({ title: 'Your lawyer joined the call' });
});
