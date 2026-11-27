import { Routes } from '@angular/router';
import { adminAuthGuard } from './data/admin-auth.guard';

export const ADMIN_ROUTES: Routes = [
  {
    path: 'login',
    title: 'Admin sign in',
    loadComponent: () => import('./pages/login.component').then((m) => m.AdminLoginComponent),
  },
  {
    // Public: opened from the emailed invite link (/admin/setup#<token>). No session needed.
    path: 'setup',
    title: 'Set up admin account',
    loadComponent: () => import('./pages/setup.component').then((m) => m.AdminSetupComponent),
  },
  {
    path: '',
    canActivate: [adminAuthGuard],
    loadComponent: () => import('./shell/admin-shell.component').then((m) => m.AdminShellComponent),
    children: [
      {
        // The V-Fest offline-coupon contest is the live campaign: its dashboard is the admin home page.
        path: '',
        pathMatch: 'full',
        title: 'V-Fest dashboard',
        loadComponent: () => import('./pages/coupons.component').then((m) => m.CouponsAdminComponent),
      },
      {
        path: 'charts',
        title: 'V-Fest charts',
        loadComponent: () => import('./pages/charts.component').then((m) => m.ChartsComponent),
      },
      {
        // Old payout-contest dashboard (Razorpay reward pools), kept for reference.
        path: 'payout',
        title: 'Payout dashboard',
        loadComponent: () => import('./pages/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'reward-plan',
        title: 'Reward plan',
        loadComponent: () =>
          import('./pages/reward-plan.component').then((m) => m.RewardPlanComponent),
      },
      {
        path: 'models',
        title: 'Phone models',
        loadComponent: () => import('./pages/models.component').then((m) => m.ModelsComponent),
      },
      { path: 'coupons', pathMatch: 'full', redirectTo: '' },
      {
        path: 'admins',
        title: 'Admins',
        loadComponent: () => import('./pages/admins.component').then((m) => m.AdminsComponent),
      },
      {
        path: 'audit',
        title: 'Audit log',
        loadComponent: () => import('./pages/audit.component').then((m) => m.AuditComponent),
      },
    ],
  },
];
