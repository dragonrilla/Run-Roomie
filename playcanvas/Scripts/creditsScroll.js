var CreditsScroll = pc.createScript('creditsScroll');

CreditsScroll.attributes.add('creditsAsset', {
    type: 'asset',
    assetType: 'text',
    title: 'Credits Text File'
});

CreditsScroll.attributes.add('mainMenuScene', {
    type: 'string',
    default: 'MainMenu',
    title: 'Main Menu Scene Name'
});

CreditsScroll.attributes.add('scrollSpeed', {
    type: 'number',
    default: 60,
    title: 'Scroll Speed (px/sec)'
});

CreditsScroll.prototype.initialize = function() {
    if (this.creditsAsset && this.creditsAsset.resource) {
        this.entity.element.text = this.creditsAsset.resource;
    }

    this.entity.setLocalPosition(0, 0, 0);
    this.isTransitioning = false;

    // Skip on mouse click or screen tap
    if (this.app.mouse) {
        this.app.mouse.on(pc.EVENT_MOUSEDOWN, this.skipToMenu, this);
    }
    if (this.app.touch) {
        this.app.touch.on(pc.EVENT_TOUCHSTART, this.skipToMenu, this);
    }

    // Clean up listeners when the entity/scene is destroyed
    this.on('destroy', function() {
        if (this.app.mouse) {
            this.app.mouse.off(pc.EVENT_MOUSEDOWN, this.skipToMenu, this);
        }
        if (this.app.touch) {
            this.app.touch.off(pc.EVENT_TOUCHSTART, this.skipToMenu, this);
        }
    }, this);
};

CreditsScroll.prototype.update = function(dt) {
    if (this.isTransitioning) return;

    // Move text upward
    this.entity.translateLocal(0, this.scrollSpeed * dt, 0);

    // Check if the entire text block has scrolled past the top of the screen
    var screenHeight = this.entity.element.screen.screen.resolution.y;
    var textHeight = this.entity.element.height;
    var currentY = this.entity.getLocalPosition().y;

    if (currentY > screenHeight + textHeight) {
        this.skipToMenu();
    }
};

CreditsScroll.prototype.skipToMenu = function() {
    if (this.isTransitioning) return;
    this.isTransitioning = true;


    if (document.pointerLockElement && document.exitPointerLock) {
        document.exitPointerLock();
    }
    this.app.scenes.changeScene(this.mainMenuScene, function(err) {
        if (err) {
            console.error('Failed to load scene:', err);
        }
    });
};
