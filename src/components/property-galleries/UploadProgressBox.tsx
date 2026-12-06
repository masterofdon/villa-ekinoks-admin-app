import { UploadJob } from '@/types';
import { getStageMessage } from '@/lib/upload-progress-sse';
import styles from './UploadProgressBox.module.css';

function getStatus(job: UploadJob) {
  switch (job.status) {
    case 'pending':
      return 'Waiting';
    case 'uploading':
      return job.stageMessage || (job.stage ? getStageMessage(job.stage) : 'Uploading');
    case 'completed':
      return 'Uploaded';
    case 'failed':
      return job.error || 'Upload failed';
  }
}

export function UploadProgressBox({ job }: { job: UploadJob }) {
  const percent = Math.round(Math.min(100, Math.max(0, job.progress)));
  return (
    <div className={styles.progress} data-status={job.status}>
      <progress aria-label={`Upload progress for ${job.file.name}`} value={percent} max={100} />
      <div className={styles.status}>
        <span>{getStatus(job)}</span>
        {job.status === 'uploading' && <span>{percent}%</span>}
      </div>
    </div>
  );
}
