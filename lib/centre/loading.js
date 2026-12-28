// Whether pictures, scans or the HDRI are still on their way: three's loaders all report to one manager. Import it
// before anything that loads.
import { DefaultLoadingManager as all } from "three";

let busy = false;
all.onStart = () => { busy = true; };
all.onLoad = () => { busy = false; };
export const fetching = () => busy;
