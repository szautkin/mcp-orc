import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Play, Server } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SERVICE_CATALOG, SERVICE_IDS } from '@star-ai/shared';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/deploy', label: 'Deploy All', icon: Play },
];

export function Sidebar() {
  return (
    <aside className="w-56 bg-white border-r border-gray-200 flex flex-col">
      <nav className="flex-1 p-3 space-y-1">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors',
                isActive
                  ? 'bg-brand-sky text-brand-indigo'
                  : 'text-brand-slate hover:bg-gray-100 hover:text-gray-900',
              )
            }
          >
            <item.icon className="w-4 h-4" />
            {item.label}
          </NavLink>
        ))}

        <div className="pt-4 pb-2 px-3">
          <p className="text-xs font-semibold text-brand-slate uppercase tracking-wider">
            Services
          </p>
        </div>

        {SERVICE_IDS.map((id) => {
          const def = SERVICE_CATALOG[id];
          return (
            <NavLink
              key={id}
              to={`/services/${id}`}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2 px-3 py-1.5 rounded-md text-sm transition-colors',
                  isActive
                    ? 'bg-brand-sky text-brand-indigo font-medium'
                    : 'text-brand-slate hover:bg-gray-100 hover:text-gray-900',
                )
              }
            >
              <Server className="w-3.5 h-3.5" />
              {def.name}
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}
