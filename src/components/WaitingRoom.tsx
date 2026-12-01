import { Hourglass, Lock, PauseCircle, TimerOff } from 'lucide-react';
import { TimerStatus } from '../shared/types';

interface WaitingRoomProps {
  status: TimerStatus;
  playerName: string;
  className: string;
}

const COPY: Record<TimerStatus, { title: string; body: string }> = {
  idle: {
    title: 'Menunggu Asisten Praktikum memulai sesi...',
    body: 'Soal, editor, dan toko sabotase akan terbuka otomatis begitu timer dijalankan. Jangan tutup halaman ini.',
  },
  paused: {
    title: 'Sesi dijeda oleh asisten praktikum.',
    body: 'Timer dan seluruh aksi dihentikan sementara. Workspace akan terbuka kembali saat asisten melanjutkan sesi.',
  },
  ended: {
    title: 'Waktu habis. Menunggu asisten mereset sesi.',
    body: 'Sesi praktikum telah berakhir. Kamu tidak bisa mengirim kode lagi sampai asisten memulai sesi baru.',
  },
  running: {
    title: 'Sesi berjalan.',
    body: 'Workspace terbuka.',
  },
};

export default function WaitingRoom({ status, playerName, className }: WaitingRoomProps) {
  const copy = COPY[status];
  const Icon = status === 'idle' ? Lock : status === 'paused' ? PauseCircle : TimerOff;

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center px-4 py-6">
      <div className="panel w-full max-w-xl">
        <div className="panel-head">
          <span className="label-mono flex items-center gap-2">
            <Hourglass className="h-3.5 w-3.5 text-vault-warn" />
            Waiting Room
          </span>
          <span className="tag border-vault-warn/40 text-vault-warn">status: {status}</span>
        </div>

        <div className="space-y-5 p-6 text-center sm:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center border border-vault-warn/40 bg-vault-warn/10">
            <Icon className="h-6 w-6 text-vault-warn" />
          </div>

          <div className="space-y-2">
            <h1 className="text-lg font-bold leading-snug tracking-[-0.01em] text-vault-text">
              {copy.title}
            </h1>
            <p className="mx-auto max-w-md text-[13px] leading-relaxed text-vault-muted">
              {copy.body}
            </p>
          </div>

          <div className="grid gap-px overflow-hidden border border-vault-line bg-vault-line text-left sm:grid-cols-2">
            <div className="bg-vault-bg px-3 py-2.5">
              <p className="label-mono">Peserta</p>
              <p className="mt-0.5 truncate font-mono text-[12px] text-vault-text">{playerName}</p>
            </div>
            <div className="bg-vault-bg px-3 py-2.5">
              <p className="label-mono">Workspace</p>
              <p className="mt-0.5 truncate font-mono text-[12px] text-vault-text">{className}</p>
            </div>
          </div>

          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-vault-muted">
            Editor &amp; tombol Run terkunci sampai sesi dimulai
          </p>
        </div>
      </div>
    </div>
  );
}
