import { bootstrapApplication } from '@angular/platform-browser';
import { Shell, shellConfig } from '@detour/web/shell';

bootstrapApplication(Shell, shellConfig).catch((err) => console.error(err));
