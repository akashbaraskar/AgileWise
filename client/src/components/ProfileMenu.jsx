import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, User as UserIcon } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getInitials } from '../utils/constants';

export default function ProfileMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  async function handleLogout() {
    setOpen(false);
    await logout();
    navigate('/login');
  }

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-2.5 rounded-full border border-white/10 bg-[#171E23] py-1 pr-3 pl-1.5 text-left transition hover:border-white/20 hover:bg-[#1C252B]"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EE703F] text-xs font-bold text-white shadow-[0_2px_10px_-2px_rgba(238,112,63,0.6)]">
          {getInitials(user?.name)}
        </div>
        <div className="hidden sm:block">
          <p className="text-xs font-semibold leading-none text-[#F2F5F7]">{user?.name}</p>
          <p className="mt-0.5 text-[11px] text-[#8796A0]">{user?.email}</p>
        </div>
        <ChevronDown className="h-3.5 w-3.5 text-[#8796A0]" />
      </button>

      {open ? (
        <div
          role="menu"
          className="tw-animate-modal absolute right-0 z-40 mt-2 w-56 rounded-2xl border border-white/12 bg-[#171E23] py-1.5 shadow-[0_20px_48px_-16px_rgba(0,0,0,0.8)]"
        >
          <div className="border-b border-white/[0.08] px-4 py-2 sm:hidden">
            <p className="text-sm font-semibold text-[#F2F5F7]">{user?.name}</p>
            <p className="truncate text-xs text-[#8796A0]">{user?.email}</p>
          </div>
          <Link
            to="/profile"
            onClick={() => setOpen(false)}
            role="menuitem"
            className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#B7C3CA] transition hover:bg-white/[0.05] hover:text-[#F2F5F7]"
          >
            <UserIcon className="h-4 w-4 text-[#8796A0]" />
            <span>Profile &amp; Security</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            role="menuitem"
            className="flex w-full items-center gap-2.5 px-4 py-2 text-sm text-[#F38074] transition hover:bg-[#E55B4D]/12"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
