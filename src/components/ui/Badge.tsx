interface BadgeProps {
  children: React.ReactNode;
  color?: 'default' | 'primary' | 'green' | 'yellow' | 'purple';
  className?: string;
}

export default function Badge({
  children,
  color = 'default',
  className = '',
}: BadgeProps) {
  const colors = {
    default: 'bg-gray-100 text-gray-700',
    primary: 'bg-indigo-100 text-indigo-700',
    green: 'bg-emerald-100 text-emerald-700',
    yellow: 'bg-yellow-100 text-yellow-700',
    purple: 'bg-purple-100 text-purple-700',
  };

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${colors[color]} ${className}`}>
      {children}
    </span>
  );
}
