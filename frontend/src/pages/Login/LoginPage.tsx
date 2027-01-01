import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Lock, User, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

const loginSchema = z.object({
  username: z.string().min(1, 'Username or email is required'),
  password: z.string().min(1, 'Password is required'),
});

type LoginForm = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (data: LoginForm) => {
    setServerError('');
    try {
      await login(data.username, data.password);
      navigate('/', { replace: true });
    } catch (err: any) {
      const d = err.response?.data;
      setServerError(
        d?.details?.detail ||
          d?.details?.non_field_errors?.[0] ||
          d?.detail ||
          d?.message ||
          'Invalid username or password.'
      );
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div className="erp-card" style={{ width: '100%', maxWidth: 400, padding: 28 }}>
        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <img
            src="/logo.png"
            alt="PrepTrack ERP"
            style={{ width: 56, height: 56, objectFit: 'contain', marginBottom: 10 }}
          />
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>PrepTrack ERP</h1>
          <p className="text-muted text-sm" style={{ marginTop: 4 }}>
            Personal Competitive Examination Preparation ERP
          </p>
        </div>

        {serverError && (
          <div className="badge badge-error" style={{ width: '100%', justifyContent: 'center', padding: 9, marginBottom: 14 }}>
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="form-group">
            <label className="form-label" htmlFor="username">Username or Email</label>
            <div style={{ position: 'relative' }}>
              <User size={15} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--text-muted)' }} />
              <input
                id="username"
                className="form-control"
                style={{ paddingLeft: 36 }}
                placeholder="Enter username or email"
                {...register('username')}
              />
            </div>
            {errors.username && <span className="form-error">{errors.username.message}</span>}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="password">Password</label>
            <div style={{ position: 'relative' }}>
              <Lock size={15} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--text-muted)' }} />
              <input
                id="password"
                type="password"
                className="form-control"
                style={{ paddingLeft: 36 }}
                placeholder="Enter password"
                {...register('password')}
              />
            </div>
            {errors.password && <span className="form-error">{errors.password.message}</span>}
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: 6 }} disabled={isSubmitting}>
            <ShieldCheck size={16} />
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
};
