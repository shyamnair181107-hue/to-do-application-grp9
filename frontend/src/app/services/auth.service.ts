import { Injectable, signal, computed, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { User } from '../models/user.model';
import { ToastService } from './toast.service';
import { environment } from '../../environments/environment';

interface AuthResponse {
  success: boolean;
  message?: string;
  token?: string;
  user?: User;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private toastService = inject(ToastService);

  private readonly API_URL = `${environment.apiUrl}/auth`;
  private readonly TOKEN_KEY = 'taskflow_token';
  private readonly AUTH_KEY = 'taskflow_ng_auth';
  private readonly USER_KEY = 'taskflow_ng_user';
  private readonly USERS_LIST_KEY = 'taskflow_ng_registered_users';

  private emptyUser: User = {
    id: '',
    name: '',
    fullName: '',
    email: '',
    role: 'user',
    title: '',
    department: '',
    status: 'Active',
    joinedDate: '',
    avatar: '',
  };

  currentUser = signal<User>(this.loadUser());
  isAuthenticated = signal<boolean>(this.loadAuth());
  registeredUsers = signal<User[]>(this.loadRegisteredUsers());
  isLoading = signal<boolean>(false);
  authError = signal<string | null>(null);

  // Computed role checks
  isAdmin = computed(() => this.isAuthenticated() && this.currentUser()?.role === 'admin');
  isUser = computed(() => this.isAuthenticated() && this.currentUser()?.role === 'user');

  constructor() {
    // Automatically persist state changes to localStorage
    effect(() => {
      try {
        localStorage.setItem(this.AUTH_KEY, JSON.stringify(this.isAuthenticated()));
        localStorage.setItem(this.USER_KEY, JSON.stringify(this.currentUser()));
        localStorage.setItem(this.USERS_LIST_KEY, JSON.stringify(this.registeredUsers()));
      } catch (e) {
        console.error('Failed to save auth state', e);
      }
    });

    // Validate persisted token with backend on boot
    const token = localStorage.getItem(this.TOKEN_KEY);
    if (token) {
      this.validateSessionWithBackend();
    }
  }

  clearError(): void {
    this.authError.set(null);
  }

  private loadAuth(): boolean {
    try {
      const token = localStorage.getItem(this.TOKEN_KEY);
      const saved = localStorage.getItem(this.AUTH_KEY);
      return Boolean(token && saved && JSON.parse(saved) === true);
    } catch {
      return false;
    }
  }

  private loadUser(): User {
    try {
      const token = localStorage.getItem(this.TOKEN_KEY);
      if (token) {
        const saved = localStorage.getItem(this.USER_KEY);
        if (saved) return JSON.parse(saved);
      }
    } catch {}
    return this.emptyUser;
  }

  private loadRegisteredUsers(): User[] {
    try {
      const saved = localStorage.getItem(this.USERS_LIST_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  }

  private registerUserIfNew(user: User): void {
    if (!user || !user.email) return;
    this.registeredUsers.update((prev) => {
      if (!prev.some((u) => u.email.toLowerCase() === user.email.toLowerCase())) {
        return [...prev, user];
      }
      return prev;
    });
  }

  private clearSessionStorage(): void {
    const user = this.currentUser();
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.AUTH_KEY);
    localStorage.removeItem(this.USER_KEY);
    localStorage.removeItem('taskflow_ng_tasks_v20');
    if (user?.id) {
      localStorage.removeItem(`taskflow_ng_tasks_${user.id}`);
    }
    this.currentUser.set(this.emptyUser);
    this.isAuthenticated.set(false);
  }

  private extractErrorMessage(err: HttpErrorResponse, fallback: string): string {
    if (err.status === 0) {
      return 'Unable to reach the authentication server. Please verify the backend is running and try again.';
    }
    if (Array.isArray(err.error?.errors) && err.error.errors.length > 0) {
      return err.error.errors[0];
    }
    if (typeof err.error?.message === 'string' && err.error.message.trim()) {
      return err.error.message;
    }
    if (err.status >= 500) {
      return 'Server error occurred during authentication. Please try again shortly.';
    }
    return fallback;
  }

  private validateSessionWithBackend(): void {
    this.http.get<{ success: boolean; user: User }>(`${this.API_URL}/me`).subscribe({
      next: (res) => {
        if (res.user) {
          this.currentUser.set(res.user);
          this.isAuthenticated.set(true);
          this.registerUserIfNew(res.user);
        }
      },
      error: (err: HttpErrorResponse) => {
        if (err.status === 401 || err.status === 403) {
          this.clearSessionStorage();
          const url = this.router.url;
          if (!url.includes('/login') && !url.includes('/admin/login')) {
            this.toastService.show('Your session has expired. Please log in again.', 'info');
            this.router.navigate([url.startsWith('/admin') ? '/admin/login' : '/login']);
          }
        }
      },
    });
  }

  // Standard User Login via API
  login(email: string, password?: string): boolean {
    if (this.isLoading()) return false;

    const payload = {
      email: (email || '').trim().toLowerCase(),
      password: password || '',
    };

    this.isLoading.set(true);
    this.authError.set(null);

    this.http.post<AuthResponse>(`${this.API_URL}/login`, payload).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        if (res.token && res.user) {
          localStorage.setItem(this.TOKEN_KEY, res.token);
          this.currentUser.set(res.user);
          this.isAuthenticated.set(true);
          this.registerUserIfNew(res.user);
          this.toastService.show(res.message || `Welcome back, ${res.user.name}!`, 'success');

          // Role-based dashboard redirection
          if (res.user.role === 'admin') {
            this.router.navigate(['/admin/dashboard']);
          } else {
            this.router.navigate(['/dashboard']);
          }
        } else {
          const msg = 'Unexpected response from login server.';
          this.authError.set(msg);
          this.toastService.show(msg, 'error');
        }
      },
      error: (err: HttpErrorResponse) => {
        this.isLoading.set(false);
        const errorMsg = this.extractErrorMessage(err, 'Login failed. Invalid email or password.');
        this.authError.set(errorMsg);
        this.toastService.show(errorMsg, 'error');
      },
    });

    return true;
  }

  // Dedicated Admin Login via API
  loginAdmin(email: string, password?: string): boolean {
    if (this.isLoading()) return false;

    const payload = {
      email: (email || '').trim().toLowerCase(),
      password: password || '',
    };

    this.isLoading.set(true);
    this.authError.set(null);

    this.http.post<AuthResponse>(`${this.API_URL}/admin/login`, payload).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        if (res.token && res.user && res.user.role === 'admin') {
          localStorage.setItem(this.TOKEN_KEY, res.token);
          this.currentUser.set(res.user);
          this.isAuthenticated.set(true);
          this.registerUserIfNew(res.user);
          this.toastService.show(res.message || 'Admin authentication successful! Access granted.', 'success');
          this.router.navigate(['/admin/dashboard']);
        } else {
          const msg = 'Access denied. Administrator privileges are required.';
          this.authError.set(msg);
          this.toastService.show(msg, 'error');
        }
      },
      error: (err: HttpErrorResponse) => {
        this.isLoading.set(false);
        const errorMsg = this.extractErrorMessage(err, 'Administrative login failed. Access denied.');
        this.authError.set(errorMsg);
        this.toastService.show(errorMsg, 'error');
      },
    });

    return true;
  }

  // User Registration / Signup via API
  signup(fullName: string, email: string, password?: string): boolean {
    if (this.isLoading()) return false;

    const payload = {
      fullName: (fullName || '').trim(),
      email: (email || '').trim().toLowerCase(),
      password: password || '',
    };

    this.isLoading.set(true);
    this.authError.set(null);

    this.http.post<AuthResponse>(`${this.API_URL}/register`, payload).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        if (res.token && res.user) {
          localStorage.setItem(this.TOKEN_KEY, res.token);
          this.currentUser.set(res.user);
          this.isAuthenticated.set(true);
          this.registerUserIfNew(res.user);
          this.toastService.show(res.message || `Account created! Welcome, ${res.user.name}.`, 'success');
          this.router.navigate(['/dashboard']);
        } else {
          const msg = 'Unexpected response from registration server.';
          this.authError.set(msg);
          this.toastService.show(msg, 'error');
        }
      },
      error: (err: HttpErrorResponse) => {
        this.isLoading.set(false);
        const errorMsg = this.extractErrorMessage(err, 'Registration failed.');
        this.authError.set(errorMsg);
        this.toastService.show(errorMsg, 'error');
      },
    });

    return true;
  }

  logout(redirectRoute?: string): void {
    this.clearSessionStorage();
    this.clearError();

    const target = redirectRoute || '/login';
    this.toastService.show('You have been logged out.', 'info');
    this.router.navigate([target]);
  }

  updateProfile(name: string, email: string, role: string): void {
    const payload = {
      fullName: name,
      email,
      title: role,
    };

    this.http.put<{ success: boolean; user: User }>(`${environment.apiUrl}/users/profile`, payload).subscribe({
      next: (res) => {
        const updated = res.user || {
          ...this.currentUser(),
          fullName: name,
          name: name.split(' ')[0],
          email,
          title: role,
          avatar: name[0].toUpperCase(),
        };
        this.currentUser.set(updated);
        this.toastService.show('Profile updated successfully!', 'success');
      },
      error: () => {
        this.toastService.show('Failed to update profile on server.', 'error');
      },
    });
  }
}
