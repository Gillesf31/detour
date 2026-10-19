import { bootstrapApplication } from '@angular/platform-browser';
import { Shell, shellConfig } from '@bm-map/web/shell';

bootstrapApplication(Shell, shellConfig).catch((err) => console.error(err));
