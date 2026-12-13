import { Injectable } from '@angular/core';
import { ApiService } from './api.service';

export interface AccessPermission {
  code: string;
  name: string;
  category: string;
  adminOnly: boolean;
}
export interface AccessRole {
  id: number;
  code: string;
  name: string;
  description: string | null;
  builtIn: boolean;
  permissions: string[];
}
export interface RoleInput {
  code: string;
  name: string;
  description: string;
  permissions: string[];
}

@Injectable({ providedIn: 'root' })
export class RbacService {
  constructor(private api: ApiService) {}
  roles() {
    return this.api.get<AccessRole[]>('/base/rbac/roles');
  }
  permissions() {
    return this.api.get<AccessPermission[]>('/base/rbac/permissions');
  }
  create(input: RoleInput) {
    return this.api.post<AccessRole>('/base/rbac/roles', input);
  }
  update(id: number, input: RoleInput) {
    return this.api.put<AccessRole>(`/base/rbac/roles/${id}`, input);
  }
  delete(id: number) {
    return this.api.delete<void>(`/base/rbac/roles/${id}`);
  }
}
