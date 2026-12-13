import { ActivatedRouteSnapshot, Router, RouterStateSnapshot } from '@angular/router';
import { AuthGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';

describe('Permission-aware route guard', () => {
  let auth: jasmine.SpyObj<AuthService>;
  let router: jasmine.SpyObj<Router>;
  let guard: AuthGuard;
  beforeEach(() => {
    auth = jasmine.createSpyObj('AuthService', [
      'isLoggedIn',
      'getRole',
      'hasPermission',
      'getRoleDashboardRoute',
    ]);
    auth.isLoggedIn.and.returnValue(true);
    auth.getRole.and.returnValue('GVHD');
    auth.getRoleDashboardRoute.and.returnValue('/teacher/dashboard');
    router = jasmine.createSpyObj('Router', ['navigate']);
    guard = new AuthGuard(auth, router);
  });
  function enter(url: string): boolean {
    return guard.canActivate({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot);
  }
  it('restricts role management to Admin even when local permission data is forged', () => {
    auth.hasPermission.and.returnValue(true);
    expect(enter('/admin/roles')).toBeFalse();
  });
  it('denies a page after its permission is revoked', () => {
    auth.hasPermission.and.returnValue(false);
    expect(enter('/teacher/rubric-evaluation')).toBeFalse();
    auth.hasPermission.and.callFake((p) => p === 'evaluations.write');
    expect(enter('/teacher/rubric-evaluation')).toBeTrue();
  });
  it('allows supplemental department duties only with scope and action permissions', () => {
    auth.hasPermission.and.callFake((p) => p === 'academic.read');
    expect(enter('/ldkbm/majors')).toBeFalse();
    auth.hasPermission.and.callFake((p) => ['academic.read', 'scope.department'].includes(p));
    expect(enter('/ldkbm/majors')).toBeTrue();
  });
});
