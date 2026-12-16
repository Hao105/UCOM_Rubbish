import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CourseQr, coursePublicUrl } from './course-qr';

@Component({
  imports: [CourseQr],
  template: `<app-course-qr [pkid]="pkid" [courseId]="courseId" />`,
})
class HostComponent {
  pkid = 2;
  courseId = 'K8S-01';
}

describe('CourseQr', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('encodes the public course URL from pkid and CourseId', () => {
    expect(coursePublicUrl(2, 'K8S-01')).toBe('https://www.uuu.com.tw/Course/Show/2/K8S-01');
    const component = fixture.debugElement.children[0].componentInstance as CourseQr;
    expect(component.url()).toBe('https://www.uuu.com.tw/Course/Show/2/K8S-01');
  });

  it('shows CourseId as the title and renders a PNG image', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.qr-title')?.textContent?.trim()).toBe('K8S-01');
    const img = el.querySelector('img') as HTMLImageElement;
    expect(img).not.toBeNull();
    expect(img.getAttribute('src')).toMatch(/^data:image\/png/);
  });

  it('download saves the QR image through a link named after the CourseId', () => {
    const component = fixture.debugElement.children[0].componentInstance as CourseQr;
    let clicked: HTMLAnchorElement | null = null;
    spyOn(HTMLAnchorElement.prototype, 'click').and.callFake(function (this: HTMLAnchorElement) {
      clicked = this;
    });

    component.download();

    expect(clicked).not.toBeNull();
    expect(clicked!.download).toBe('course-K8S-01-qr.png');
    expect(clicked!.href).toMatch(/^data:image\/png/);
  });
});
