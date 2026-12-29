const STATUS_LABELS = {
  new: 'New to review',
  shortlisted: 'Shortlisted',
  interviewing: 'Interviewing',
  offer: 'Offer out',
  placed: 'Placed',
  passed: 'Passed',
};

const AVAILABILITY_LABELS = {
  actively_interviewing: 'Actively interviewing',
  open_to_offers: 'Open to offers',
  employed: 'Employed',
  not_available: 'Not available',
  unknown: 'Availability unknown',
};

export function StatusBadge({ status }) {
  return <span className={`badge badge--status badge--${status || 'new'}`}>{STATUS_LABELS[status] || status}</span>;
}

export function AvailabilityBadge({ code, label }) {
  return (
    <span className={`badge badge--availability badge--${code || 'unknown'}`}>
      {label || AVAILABILITY_LABELS[code] || 'Availability unknown'}
    </span>
  );
}

export { STATUS_LABELS, AVAILABILITY_LABELS };
