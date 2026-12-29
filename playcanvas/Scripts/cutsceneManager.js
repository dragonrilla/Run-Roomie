var CutsceneManager = pc.createScript('cutsceneManager');

// initialize code called once per entity
CutsceneManager.prototype.initialize = function() {

};

// update code called every frame
CutsceneManager.prototype.update = function(dt) {

};
// what shld be in this script?
// Start cutscene + End cutscene
// if scene manager is to direct users to the scene. button onclick direct to the specific scene named in atrributes
// then cutsceneManager is just play the video. button onclick play the exact video named in attributes
// maybe setTimeout also for time, and transitions all can put here?

// for all cutscnenes, initialise player to be player.rigidbody.type set to static. so that easieest to disabel the moving scripts? cuz j have more than one

var IntroVideo = pc.createScript('introVideo');

// Script attributes configurable in the PlayCanvas Editor
IntroVideo.attributes.add('videoAsset', {
 type: 'asset',
 title: 'Video Asset (MP4)'
});

IntroVideo.attributes.add('introCamera', {
 type: 'entity',
 title: 'Intro Camera'
});

IntroVideo.attributes.add('p1Camera', {
 type: 'entity',
 title: 'Player 1 Camera'
});

IntroVideo.attributes.add('p2Camera', {
 type: 'entity',
 title: 'Player 2 Camera'
});

IntroVideo.attributes.add('screenMaterial', {
 type: 'asset',
 assetType: 'material',
 title: 'Screen Material'
});

IntroVideo.attributes.add('fadeDuration', {
 type: 'number',
 default: 0.8,
 title: 'Fade Duration (Seconds)'
});

IntroVideo.prototype.initialize = function () {
 this.controller = this;

 // Ensure the intro camera is active and player camera is disabled at the start
 if (this.introCamera) this.introCamera.enabled = true;
 if (this.p1Camera && this.p2Camera) this.p1Camera.enabled = false;
this.p2Camera.enabled = false;

// Create a full-screen black overlay for smooth fading
 var fadeOverlay = document.createElement('div');
 fadeOverlay.style.position = 'fixed';
 fadeOverlay.style.top = '0';
 fadeOverlay.style.left = '0';
 fadeOverlay.style.width = '100vw';
 fadeOverlay.style.height = '100vh';
 fadeOverlay.style.backgroundColor = '#000000';
 fadeOverlay.style.opacity = '0';
 fadeOverlay.style.pointerEvents = 'none';
 fadeOverlay.style.zIndex = '9999';
 fadeOverlay.style.transition = 'opacity ' + this.fadeDuration + 's ease-in-out';
 document.body.appendChild(fadeOverlay);
 this.fadeOverlay = fadeOverlay;

 // Clean up overlay if the entity or app is destroyed
 this.on('destroy', function () {
 if (this.fadeOverlay && this.fadeOverlay.parentNode) {
 this.fadeOverlay.parentNode.removeChild(this.fadeOverlay);
 }
 }, this);


 // Create a PlayCanvas texture and bind it to the video
 this.videoTexture = new pc.Texture(this.app.graphicsDevice, {
 format: pc.PIXELFORMAT_R8_G8_B8,
 minFilter: pc.FILTER_LINEAR,
 magFilter: pc.FILTER_LINEAR,
 addressU: pc.ADDRESS_CLAMP_TO_EDGE,
 addressV: pc.ADDRESS_CLAMP_TO_EDGE,
 mipmaps: false
 });
 this.videoTexture.setSource(video);

 // Apply texture to the screen material once video metadata is ready
 video.addEventListener('loadeddata', function () {
 if (this.screenMaterial && this.screenMaterial.resource) {
 var mat = this.screenMaterial.resource;
 mat.diffuseMap = this.videoTexture;
 mat.emissiveMap = this.videoTexture;
 mat.update();
 }
 }.bind(this));

// Trigger fade-to-black when the video finishes
 video.addEventListener('ended', this.onVideoEnd.bind(this));

 // Listen for the video ending to transition to the player camera
 video.addEventListener('ended', this.onVideoEnd.bind(this));



IntroVideo.prototype.update = function (dt) {
 // Upload new video frames to the GPU texture while playing
 if (this.video && this.videoTexture && !this.video.paused && !this.video.ended) {
 this.videoTexture.upload();
 }
};

//Transition Logic
IntroVideo.prototype.onVideoEnd = function () {
 var durationMs = this.fadeDuration * 1000;

 // 1. Fade screen to black
 this.fadeOverlay.style.opacity = '1';

 // 2. Once screen is completely black, swap cameras and fade back in
 setTimeout(function () {
 if (this.introCamera) {
 this.introCamera.enabled = false;
 }
 if (this.p1Camera && this.p2Camera) {
 this.p1Camera.enabled = true;
this.p2Camera.enabled = true;
 }

 // Fade from black into the player camera
 this.fadeOverlay.style.opacity = '0';

 // 3. Remove overlay and disable video entity after fade-in completes
 setTimeout(function () {
 if (this.fadeOverlay && this.fadeOverlay.parentNode) {
 this.fadeOverlay.parentNode.removeChild(this.fadeOverlay);
 }
 this.entity.enabled = false;
 }.bind(this), durationMs);

 }.bind(this), durationMs);
};
}