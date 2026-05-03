import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const AdminRoute = ({ children }) => {
  const { user } = useAuth();
  if (!user)                  return <Navigate to="/login" replace />;
  if (user.role !== 'Admin')  return <Navigate to="/home"  replace />;
  return children;
};

export default AdminRoute;
