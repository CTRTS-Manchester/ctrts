import { Routes } from '@angular/router';
import { Home } from './pages/home/home';

export const routes: Routes = [
  { path: '', component: Home, title: 'CT Registration and Title Services | Manchester, CT' },
  {
    path: 'book',
    loadComponent: () => import('./pages/book/book').then((m) => m.Book),
    title: 'Make an Appointment | CT Registration and Title Services',
  },
  {
    path: 'admin',
    loadComponent: () => import('./pages/admin/admin').then((m) => m.Admin),
    title: 'Admin | CT Registration and Title Services',
  },
  { path: '**', redirectTo: '' },
];
