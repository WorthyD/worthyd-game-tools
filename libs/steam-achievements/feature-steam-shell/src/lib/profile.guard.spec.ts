import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { providePageTesting } from './testing';
import { requireProfileGuard, skipProfileSelectGuard } from './profile.guard';

const run = (guard: typeof requireProfileGuard) =>
  TestBed.runInInjectionContext(() => guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));

describe('profile guards', () => {
  afterEach(() => localStorage.clear());

  it('let a remembered profile into the library and past the picker', () => {
    TestBed.configureTestingModule({ providers: providePageTesting() });
    expect(run(requireProfileGuard)).toBe(true);
    const redirect = run(skipProfileSelectGuard) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(redirect)).toBe('/library');
  });

  it('send people without a profile to the picker', () => {
    const providers = providePageTesting();
    localStorage.clear();
    TestBed.configureTestingModule({ providers });
    const redirect = run(requireProfileGuard) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(redirect)).toBe('/');
    expect(run(skipProfileSelectGuard)).toBe(true);
  });
});
