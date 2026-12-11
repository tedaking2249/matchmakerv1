import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import useIsMobile from '../../hooks/useIsMobile';
import './BottomNav.css';

export default function BottomNav({ unreadChats, unreadCount }) {
  const { pathname } = useLocation();
  const isMobile = useIsMobile();
  const show = isMobile && !pathname.startsWith('/chat/'); // keep the message box clear

  useEffect(() => {
    if (!show) return undefined;
    document.body.classList.add('has-bottom-nav');
    return () => document.body.classList.remove('has-bottom-nav');
  }, [show]);

  if (!show) return null;
  const tabs = [
    ['/home', '\u2728', 'Home'],
    ['/discover', '\u{1F49C}', 'Discover'],
    ['/matches', '\u2764\uFE0F', 'Matches'],
    ['/chat-list', '\u{1F4AC}', 'Chat', unreadChats],
    ['/notifications', '\u{1F514}', 'Alerts', unreadCount],
    ['/profile', '\u{1F464}', 'Profile'],
  ];

  return createPortal(
    <nav className="bottomNav" aria-label="Main">
      {tabs.map(([to, icon, label, badge]) => (
        <Link key={to} to={to} className={pathname === to ? 'active' : ''}>
          <span>{icon}</span>
          {label}
          {badge > 0 && <b>{badge > 99 ? '99+' : badge}</b>}
        </Link>
      ))}
    </nav>,
    document.body
  );
}
