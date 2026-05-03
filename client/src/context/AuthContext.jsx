import React, { createContext, useState, useCallback } from 'react';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('user');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      // Validate the stored object has the minimum required fields
      if (!parsed?.role || !parsed?.email) {
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        return null;
      }
      return parsed;
    } catch {
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      return null;
    }
  });

  const login = useCallback((userData, token) => {
    // Wipe any previous session completely before storing the new one
    localStorage.clear();
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
  }, []);

  const logout = useCallback(() => {
    localStorage.clear();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      login,
      logout,
      isAdmin:    user?.role === 'Admin',
      isUser:     user?.role === 'User',
      isLoggedIn: !!user,
    }}>
      {children}
    </AuthContext.Provider>
  );
};
