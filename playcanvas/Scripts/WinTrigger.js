

var WinTrigger = pc.createScript('WinTrigger');

// Optional: Reference a UI screen or text entity to show a win message
WinTrigger.attributes.add('winText', { type: 'entity', title: 'Win Text' });
WinTrigger.attributes.add('nextSceneName', { type: 'string', default: 'Level 2', title: 'Next Scene Name' });
WinTrigger.attributes.add('delaySeconds', { type: 'number', default: 3, title: 'Delay (Seconds)' });

WinTrigger.prototype.initialize = function() {
    console.log ("initialized");
    this.winText.enabled = false;
    this.hasWon = false; // Prevents triggering multiple times
    this.app.on('end', this.onManualEnd, this);
    this.entity.collision.on('triggerenter', this.onTriggerEnter, this);

    this.on('destroy', function() {
        this.app.off('end', this.onManualEnd, this);
    }, this);
};

// temp solution in case i lazy to walk to trigger, can comment out 
WinTrigger.prototype.onManualEnd = function(isPressed) {
    // Only trigger on the exact frame P was pressed (true), ignore false frames
    if (!isPressed || this.hasWon) return;

    console.log('Manual win triggered via P key');
    this.hasWon = true;
    this.winText.enabled = true;
    console.log('displayed winText');

};

WinTrigger.prototype.onTriggerEnter = function(otherEntity) {
    // Ignore if already triggered or if it's not the player
    console.log ("onTriggerEnter");
    
    if (this.hasWon) {
        console.log ("this hasWon triggered");
        return;
    }

    if (otherEntity.tags.has('player')) {
        console.log ("detetcted player");
        this.hasWon = true; // can reuse this tag for scores

        this.winText.enabled = true;
        console.log ("displayed winTEtx");
        

        // 2. Wait for the specified delay, then change the scene
        setTimeout(function() {
            this.app.scenes.changeScene(this.nextSceneName);
        }.bind(this), this.delaySeconds * 1000);
    }
};

// Note for future Collision Trigger events: add _nocol to stop add-collider from adding both collision and rigidbody. 
// You also cannot add rigidbody and disable it,
// apprently it still detects it, but does not at its physical shape. but because its still a rigidbody, so it will be affected in some way idk why.

/* if (this.app.on('onTriggerEnter') || time == 830am ) {

}*/