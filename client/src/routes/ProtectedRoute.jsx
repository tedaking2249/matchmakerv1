import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const ProtectedRoute = ({ children }) => {
  const { user } = useAuth();
  const location = useLocation();
  if (!user)                 return <Navigate to="/login" state={{ from: location }} replace />;
  if (user.role === 'Admin') return <Navigate to="/admin" replace />;
  return children;
};

export default ProtectedRoute;
