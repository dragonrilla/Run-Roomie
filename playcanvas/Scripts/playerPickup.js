class PickupController{

    /**
     * @param {AppBase} app - The application.
     * @param {Entity} camera - The player camera entity.
     * @param {Entity} grabPoint - The object grab point entity.
     * @param {Entity} player - The player entity.
     */
    constructor(app, camera, grabPoint, player, playerId = 'player1') {
        this.app = app;
        this.playerCamera = camera;
        this.objectGrabPoint = grabPoint;
        this.heldObject = null;
        this.entity = player;
        this.playerId = playerId;
        this.pickupDistance = 2.0;
        this.textPrompt = '';
    }

    get currentHeldObject() {
        return this.heldObject;
    }

    raycastLogic(){
        // Safety check
        if (!this.playerCamera) return null;

        // Raycasting
        const cameraForward = this.playerCamera.forward;
        const playerRigidBody = this.app.systems.rigidbody;
        const startRaycast = this.playerCamera.getPosition();
        const endRaycast = new pc.Vec3().copy(cameraForward).mulScalar(this.pickupDistance).add(startRaycast);

        // Define the current player
        const myRoot = this.entity;
        const heldObject = this.heldObject;

        // hit everything within line of sight (EXCEPT the current player)
        // const raycastHit = vv
        return playerRigidBody.raycastFirst(startRaycast, endRaycast, {
            filterCallback: (entity) => entity !== myRoot && entity !== heldObject
            // can check on entity !== heldObject
        });

        // to retrieve raycastHit >> const raycastHit = this.raycastLogic();
    }

    getPlayerId() {
        const id = String(this.playerId || '').toLowerCase();
        if (id.includes('2') || id === 'p2') return 2;
        return 1;
    }

    // check if object can be interactable
    findInteractableScript(object) {
        let raycastedObject = object;

        while (raycastedObject) {
            if (raycastedObject.script) {
                if (raycastedObject.script.npcDialogueController) {
                    return raycastedObject.script.npcDialogueController;
                }
                
                if (Array.isArray(raycastedObject.script.scripts)) {
                    for (let i = 0; i < raycastedObject.script.scripts.length; i++) {
                        var selectedScript = raycastedObject.script.scripts[i];

                        // check if the selectedScript contains interact()
                        if (typeof selectedScript.interact === 'function') {
                            return selectedScript;
                        }
                    }
                }
            }
            raycastedObject = raycastedObject.parent;
        }
        return null;
    }

    setInteractionText(raycastHit) {
        const playerId = this.getPlayerId();
        const pickupKey = playerId === 1 ? '[E]' : '[O]';
        const dropKey = playerId === 1 ? '[Q]' : '[U]';
        const throwKey = playerId === 1 ? '[R]' : '[P]';

        if (raycastHit) {
            const interactableText = this.findInteractableScript(raycastHit.entity);
            if (interactableText && typeof interactableText.message === 'function') {
                return interactableText.message(playerId);
            }

            const hitEntity = raycastHit.entity;
            if (!this.heldObject && hitEntity?.script?.objectGrabScript) {
                return `${pickupKey} to pick up`;
            }
        }

        if (this.heldObject) {
            const heldInteractable = this.findInteractableScript(this.heldObject);
            if (heldInteractable && typeof heldInteractable.message === 'function') {
                return `${heldInteractable.message(playerId)}  |  ${dropKey} Drop  ${throwKey} Throw`;
            }
            return `${dropKey} Drop  ${throwKey} Throw`;
        }

        return '';
    }
    
    handleInteract(targetEntity = null) {
        console.log("at handleInteract");
        const playerNum = this.getPlayerId();

        const context = {
            playerNum,
            statsBar: this.entity?.script?.statsBar ?? null
        };

        if (this.heldObject) {
            const interactScript = this.findInteractableScript(this.heldObject);
            if (interactScript) {
                interactScript.interact(context);
                return;
            }
        }

        if (targetEntity) {
            const worldInteractScript = this.findInteractableScript(targetEntity);
            if (worldInteractScript) {
                worldInteractScript.interact(context);
            }
        }
    }

    

    /**
     * Handle pickup logic
     */
    handlePickup() {
        console.log("handlePickup called!");
        const raycastHit = this.raycastLogic();

        if (this.heldObject == null) {
            // if raycast hits nothing, do nothing
            if (!raycastHit) {
                console.log("Raycast hit nothing within distance 2.0.");
                return;
            } 

            // if raycast hit something, and the hitted object has ObjectGrabScript
            if (raycastHit.entity.script && raycastHit.entity.script.objectGrabScript) {
                console.log("Hit: " + raycastHit.entity.name);

                // set heldObject to the hitted entity
                this.heldObject = raycastHit.entity;

                this.heldObject.once('destroy', () => {
                    if (this.heldObject === raycastHit.entity) {
                        this.heldObject = null;
                        console.log("heldObject reset to null via entity destroy");
                    }
                });

                const grabScript = this.heldObject.script.objectGrabScript;
                grabScript.controller.grab(this.objectGrabPoint, this.playerCamera);
                return;
            }
            /*else {
                console.log("entity no ObjectGrabScript, going to handleInteract");
                targettedEntity = raycastHit.entity;
                this.handleInteract();
                //is it possible to do this instead?
                this.handleInteract(targettedEntity);
            }*/
            console.log("entity no ObjectGrabScript, going to handleInteract");
            const targetedEntity = raycastHit.entity;
            this.handleInteract(targetedEntity);
        } else {
            console.log("at handlePickup");
            this.handleInteract();
        }

        // if something already in hand, try execute interact()
        /*else {
            if (this.heldObject != null) {
                console.log ("at handlePickup");
                this.handleInteract();

                this.entity.once('destroy', () => {
                    this.heldObject = null;
                    console.log ("heldObject reset to null with .once destory");
                });

                
            }     
        }*/
    }

    // IMPORTANT
    // stop players from dropping things below the ground


    /**
     * Handle drop logic
     */
    handleDrop(){
        console.log("handleDrop called!");

        if (this.heldObject == null) {
            console.log ("Nothing to drop, exiting function.")
            return;
        }
        // If Player already holding something, drop item
        if (this.heldObject != null){
            console.log ("Dropping something")
            try{
                const grabScript = this.heldObject.script.objectGrabScript;
                grabScript.controller.drop();
            }
            catch(err){
                console.warn("Dropping failed.");
            }
            finally{
                this.heldObject = null;
            }
        }
        
    }

    /**
     * Handle throw logic
     * @param {number} throwForce = 10.0; - The throw force.
     */
    handleThrow(throwForce = 10.0){
        console.log("handleThrow called!");

        if (this.heldObject == null) return;

        // If Player already holding something, yeet item
        if (this.heldObject != null){
            try{
                const throwDir = this.objectGrabPoint.forward;
                const throwImpulse = new pc.Vec3().copy(throwDir).mulScalar(throwForce);
                
                // this.heldObject.rigidbody.applyImpulse(0, throwImpulse, 0);
                const grabScript = this.heldObject.script.objectGrabScript;
                // change body to dynamic
                grabScript.controller.drop();

                // add impulse
                this.heldObject.rigidbody.applyImpulse(throwImpulse);
                
            }
            catch (err) {
                console.warn ("Throwing failed.", err)
            }
            finally{
                this.heldObject = null;
            }
        }
        
    }

    /**
     * @param {number} dt - The delta time.
     */
    update(dt){
        const raycastHit = this.raycastLogic();
        const prompt = this.setInteractionText(raycastHit);

        if (prompt !== this.textPrompt) {
            this.textPrompt = prompt;
            this.app.fire(`${this.entity.name}:prompt`, prompt);
        }
    }

}

const PlayerPickup = pc.createScript('playerPickup');

PlayerPickup.attributes.add('playerId', { type: 'string', title: 'Player ID' }); 
PlayerPickup.attributes.add('playerCamera', { type: 'entity' });
PlayerPickup.attributes.add('objectGrabPoint', { type: 'entity' });

PlayerPickup.prototype.initialize = function() {
    console.log("PlayerPickup initializing for Player ID: ", this.playerId);

    this.controller = new PickupController(this.app, this.playerCamera, this.objectGrabPoint, this.entity, this.playerId);
    //this.destroy();

    this._onInteract = () => {
        const now = performance.now();
        if (this._lastInteractMs && now - this._lastInteractMs < 150) {
            return;
        }
        this._lastInteractMs = now;

        console.log(`Interact script for ${this.playerId} heard interact event from input.js! Trigerring handlePickup() in PLayerPickup`);
        this.controller.handlePickup();
    };

    this._onDrop = () => {
        console.log(`Drop script for ${this.playerId} heard drop from input.js! Trigerring handleDrop()`);
        this.controller.handleDrop();
    };

    this._onThrow = () => {
        console.log(`Throw script for ${this.playerId} heard throwItem from input.js! Trigerring handleThrow()`);
        this.controller.handleThrow();
    };

    this.app.on(`${this.playerId}:interact`, this._onInteract);
    this.app.on(`${this.playerId}:drop`, this._onDrop);
    this.app.on(`${this.playerId}:throwItem`, this._onThrow);
}

PlayerPickup.prototype.update = function(dt) {
    this.controller.update(dt);
}

// Clean up event listener to prevent memory leaks if entity is destroyed
PlayerPickup.prototype.destroy = function() {
    if (this._onInteract) this.app.off(`${this.playerId}:interact`, this._onInteract);
    if (this._onDrop) this.app.off(`${this.playerId}:drop`, this._onDrop);
    if (this._onThrow) this.app.off(`${this.playerId}:throwItem`, this._onThrow);

    this._onInteract = null;
    this._onDrop = null;
    this._onThrow = null;
};