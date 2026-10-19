import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** The page frame: site title, then the feature the route points to. */
@Component({
  selector: 'bm-shell',
  imports: [RouterOutlet],
  host: { class: 'flex h-dvh flex-col' },
  template: `<h1 class="px-4 pt-8 pb-4 text-display text-primary md:px-6">
      Discover Places in Brome-Missisquoi
    </h1>
    <router-outlet />`,
})
export class Shell {}
