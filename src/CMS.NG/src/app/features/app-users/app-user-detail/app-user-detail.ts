import { Component, OnInit, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { ChipModule } from 'primeng/chip';
import { AppUser } from '../../../core/models/app-user.model';
import { AppUserService } from '../../../core/services/app-user.service';

@Component({
  selector: 'app-app-user-detail',
  imports: [DatePipe, RouterLink, ButtonModule, ChipModule],
  templateUrl: './app-user-detail.html',
  styleUrl: './app-user-detail.scss',
})
export class AppUserDetail implements OnInit {
  private readonly service = inject(AppUserService);

  /** Route param `:id` (pkid), bound via withComponentInputBinding. */
  readonly id = input.required<string>();

  readonly user = signal<AppUser | null>(null);
  readonly notFound = signal(false);

  ngOnInit(): void {
    this.service.get(Number(this.id())).subscribe({
      next: (u) => this.user.set(u),
      error: () => this.notFound.set(true),
    });
  }
}
