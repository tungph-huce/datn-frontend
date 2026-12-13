import { Component, Input, OnInit } from '@angular/core';
import { MenuItem, ldkbmMenu } from '../../core/config/menu.config';
import { routePermission } from '../../core/config/route-permissions';
import { AuthService } from '../../core/services/auth.service';

@Component({
  standalone: false,
  selector: 'app-sidebar',
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.scss'],
})
export class SidebarComponent implements OnInit {
  @Input() menuItems: MenuItem[] = [];
  @Input() roleName: string = 'Quản lý ĐATN';
  isAdmin = false;
  isCollapsed = false;

  constructor(private authService: AuthService) {}

  get visibleMenuItems(): MenuItem[] {
    const items = [...this.menuItems];
    if (
      this.authService.getRole() === 'GVHD' &&
      this.authService.hasPermission('scope.department')
    ) {
      items.push(...ldkbmMenu.filter((item) => !item.exact));
    }
    return items.filter((item) => {
      const permission = routePermission(item.route);
      return !permission || this.authService.hasPermission(permission);
    });
  }

  ngOnInit(): void {
    const user = this.authService.getCurrentUser();
    this.isAdmin = user?.role === 'ADMIN';
    this.isCollapsed = localStorage.getItem('sidebarCollapsed') === 'true';
    this.applyCollapsedState();
  }

  toggleSidebar(): void {
    this.isCollapsed = !this.isCollapsed;
    localStorage.setItem('sidebarCollapsed', String(this.isCollapsed));
    this.applyCollapsedState();
  }

  private applyCollapsedState(): void {
    document.body.classList.toggle('sidebar-collapsed', this.isCollapsed);
  }
}
