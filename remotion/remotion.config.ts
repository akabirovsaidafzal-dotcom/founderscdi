import { Config } from "@remotion/cli/config";

// The Next app's public folder: brand marks and the 3D headphones/pen are shared, not copied.
Config.setPublicDir("../public");
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
