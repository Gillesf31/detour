import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { PlacesMap } from '@bm-map/places/ui-web';

@Component({
  imports: [RouterModule, PlacesMap],
  selector: 'app-root',
  host: { class: 'flex h-dvh flex-col' },
  templateUrl: './app.html',
})
export class App {}
