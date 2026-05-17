type MockAvatarProps = {
  size?: 'sm' | 'md' | 'lg';
  muted?: boolean;
  label?: string;
};

export function MockAvatar({ size = 'md', muted = false, label }: MockAvatarProps) {
  return (
    <div className={`mock-avatar ${size} ${muted ? 'muted' : ''}`}>
      <div className="avatar-halo" />
      <div className="avatar-head" />
      <div className="avatar-body" />
      {label ? <span>{label}</span> : null}
    </div>
  );
}
