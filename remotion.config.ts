import { Config } from '@remotion/cli/config';

// Entry point default
Config.setEntryPoint('src/index.ts');

// Hemat RAM & CPU (optimal untuk 4 core / 8 GB RAM)
Config.setConcurrency(2);
Config.setOffthreadVideoCacheSizeInBytes(256 * 1024 * 1024); // Batas cache 256 MB
Config.setMaxTimelineTracks(6);
Config.setAudioContextMode('suspend-when-idle');

// Format frame & encoding ringan, cepat, dan stabil di Windows
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(80);
Config.setCodec('h264');
Config.setCrf(23);
Config.setX264Preset('veryfast');
Config.setHardwareAcceleration('disable');
Config.setOverwriteOutput(true);
Config.setCachingEnabled(true);

// Gunakan chrome-headless-shell (jauh lebih ringan RAM dibanding Chrome desktop penuh)
Config.setChromeMode('headless-shell');
