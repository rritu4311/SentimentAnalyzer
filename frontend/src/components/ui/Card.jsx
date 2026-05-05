import { cn } from '../../lib/utils';

const Card = ({ children, className = '', ...props }) => {
  return (
    <div className={cn('rounded-xl border border-gray-200 bg-white shadow-sm', className)} {...props}>
      {children}
    </div>
  );
};

const CardHeader = ({ children, className = '' }) => {
  return <div className={cn('p-6 pb-4', className)}>{children}</div>;
};

const CardTitle = ({ children, className = '' }) => {
  return <h3 className={cn('text-lg font-semibold text-gray-800', className)}>{children}</h3>;
};

const CardContent = ({ children, className = '' }) => {
  return <div className={cn('p-6 pt-0', className)}>{children}</div>;
};

export { Card, CardHeader, CardTitle, CardContent };
