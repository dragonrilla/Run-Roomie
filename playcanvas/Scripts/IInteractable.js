// --- DOOR SCRIPT ---
var { createScript } = pc;

const DoorScript = createScript('doorObject');
DoorScript.attributes.add('p1_PromptText', { type: 'string', default: '[E] to open door' });
DoorScript.attributes.add('p1_StopText', { type: 'string', default: '[E] to close door' });
DoorScript.attributes.add('p2_PromptText', { type: 'string', default: '[O] to open door' });
DoorScript.attributes.add('p2_StopText', { type: 'string', default: '[O] to close door' });
DoorScript.attributes.add('toggleParam', { type: 'string', default: 'isOpened' });
DoorScript.attributes.add('animEntity', { type: 'entity', title: 'ElevatorAnimation Entity (with Anim)' });

DoorScript.prototype.initialize = function() {
    this.isOpened = false;
}

DoorScript.prototype.getPlayerId = function(actor) {
    if (!actor) return 1;

    // 1. Check entity tags first 
    const entity = actor.entity || actor;
    if (entity && entity.tags) {
        if (entity.tags.has('player2')) return 2;
        if (entity.tags.has('player1')) return 1;
    }

    if (typeof actor === 'number') {
        return actor;
    }
    return actor.playerId || actor.playerNum || 1;

}

DoorScript.prototype.message = function(actor) {
    const playerId = this.getPlayerId(actor);

    if (playerId === 2) {
        return this.isOpened ? this.p2_StopText : this.p2_PromptText;
    }
    return this.isOpened ? this.p1_StopText : this.p1_PromptText;
};

DoorScript.prototype.interact = function(actor) {
    this.isOpened = !this.isOpened;

    const target = this.animEntity || this.entity.parent || this.entity;
    if (target?.anim && this.toggleParam) {
        target.anim.setBoolean(this.toggleParam, this.isOpened);
    }
    return null;
};


// --- Eve
// --- FOOD SCRIPT ---
/*export class Food extends Script{
	// Attributes show up in the PlayCanvas Editor Inspector
    static get attributes() {
        return {
            eatText: { type: 'string', default: '[E] to eat' },
            pickupText: { type: 'string', default: '[E] to pick up' },
            addStamina: { type: 'number', default: 2}
        };
    }

    /**
     * @private
     * @type {string}
     
    eatText;

    /**
     * @private
     * @type {string}
     
    pickupText;

	initialize() {
        this.isPickedUp = false;
    }

    message() {
        return this.isPickedUp ? this.eatText : this.pickupText;
    }

	interact() {
        if (this.isPickedUp) {
            // Restore stamina on player, then destroy the food entity
            // player.addStamina(this.staminaRestore);
            this.entity.destroy();
        } else {
            this.isPickedUp = true;
            // Logic to attach food to player's hand here
        }
    }
}	
Food.scriptName = 'food';*/

//Legacy version
var { createScript } = pc;

const FoodScript = createScript('foodObject');

// Attributes
// bug: p2 should see [/] to eat, [/] to pick up
FoodScript.attributes.add('eatText', { type: 'string', default: '[E] to eat' });
FoodScript.attributes.add('pickupText', { type: 'string', default: '[E] to pick up' });
FoodScript.attributes.add('addStamina', { type: 'number', default: 2 });

FoodScript.prototype.initialize = function() {
    this.isPickedUp = false;
};

FoodScript.prototype.message = function() {
    /*if (this.isPickedUp) { // is this.isPickedUp is true, then e to eat
        console.log(this.eatText);
    }
    else {
        console.log(this.pickupText);
    }*/
    return this.isPickedUp ? this.eatText : this.pickupText;
};


FoodScript.prototype.interact = function() {
    console.log("Food eaten! Destroying entity.");
    this.entity.destroy();

    /*if (this.isPickedUp) {
        // Restore stamina on player here if needed
        console.log("Food eaten! Destroying entity.");
        this.entity.destroy();
    } else {
        this.isPickedUp = true;
        console.log("Food picked up!");
        // Logic to attach food to player's hand here
    }*/

    // bug: players have to click E twice to eat, because handlePickup doesnt trigger .inetract();
    // bug: if players drop food, if its E to eat, not E to pickup
};

var { createScript } = pc;

const ShowerScript = createScript('showerObject');

ShowerScript.attributes.add('p1_PromptText', { type: 'string', default: '[E] to shower' });
ShowerScript.attributes.add('p1_StopText', { type: 'string', default: '[E] to turn off shower' });
ShowerScript.attributes.add('p2_PromptText', { type: 'string', default: '[O] to shower' });
ShowerScript.attributes.add('p2_StopText', { type: 'string', default: '[O] to turn off shower' });
ShowerScript.attributes.add('busyText', { type: 'string', default: 'Shower is in use, wait your turn' });
ShowerScript.attributes.add('p1Entity', { type: 'entity' });
ShowerScript.attributes.add('p2Entity', { type: 'entity' });
ShowerScript.attributes.add('p1StatsBarEntity', { type: 'entity' });
ShowerScript.attributes.add('p2StatsBarEntity', { type: 'entity' });
ShowerScript.attributes.add('waterParticlesEntity', { type: 'entity' });
ShowerScript.attributes.add('maxDistance', { type: 'number', default: 3.0 });
ShowerScript.attributes.add('pointsPerSecond', { type: 'number', default: 0.5 });

ShowerScript.prototype.initialize = function () {
    this.isShowering = false;
    this.activePlayerNum = null;
    this.activePlayerEntity = null;
    this.activeStatsBar = null;

    if (this.waterParticlesEntity) {
        this.waterParticlesEntity.enabled = false;
    }
};

ShowerScript.prototype._resolvePlayerNum = function (playerOrNum) {
    if (typeof playerOrNum === 'object' && playerOrNum !== null) {
        const raw = playerOrNum.playerNum ?? playerOrNum.playerId ?? 1;
        if (typeof raw === 'string') {
            const s = raw.toLowerCase();
            return (s.includes('2') || s === 'p2') ? 2 : 1;
        }
        return raw === 2 ? 2 : 1;
    }
    return playerOrNum === 2 ? 2 : 1;
};

ShowerScript.prototype.message = function (playerOrNum = 1) {
    const playerNum = this._resolvePlayerNum(playerOrNum);

    if (this.isShowering && this.activePlayerNum !== null && this.activePlayerNum !== playerNum) {
        return this.busyText;
    }

    if (playerNum === 2) {
        return this.isShowering ? this.p2_StopText : this.p2_PromptText;
    }

    return this.isShowering ? this.p1_StopText : this.p1_PromptText;
};

ShowerScript.prototype.interact = function (playerOrNum = 1) {
    const playerNum = this._resolvePlayerNum(playerOrNum);
    const playerObj = typeof playerOrNum === 'object' && playerOrNum !== null
        ? playerOrNum
        : null;

    if (this.isShowering) {
        // Block the other player while in use
        if (this.activePlayerNum !== null && this.activePlayerNum !== playerNum) {
            return this.busyText;
        }

        this._stopShower();
        return '';
    }

    this.isShowering = true;
    this.activePlayerNum = playerNum;
    this.activePlayerEntity =
        playerObj?.entity ??
        (playerNum === 2 ? this.p2Entity : this.p1Entity);
    this.activeStatsBar =
        playerObj?.statsBar ??
        (playerNum === 2 ? this.p2StatsBarEntity : this.p1StatsBarEntity);

    if (this.waterParticlesEntity) {
        this.waterParticlesEntity.enabled = true;
    }

    console.log ("Shower is ON");
    return '';
};

ShowerScript.prototype._stopShower = function () {
    this.isShowering = false;
    this.activePlayerNum = null;
    this.activePlayerEntity = null;
    this.activeStatsBar = null;

    if (this.waterParticlesEntity) {
        this.waterParticlesEntity.enabled = false;
    }

    console.log ("Shower is OFF");
};

ShowerScript.prototype.update = function (dt) {
    if (!this.isShowering) return;

    const playerEntity = this.activePlayerEntity;
    if (!playerEntity) {
        this._stopShower();
        return;
    }

    const distance = this.entity.getPosition().distance(playerEntity.getPosition());
    if (this.maxDistance > 0 && distance > this.maxDistance) {
        this._stopShower();
        return;
    }

    const uiStats = this.activeStatsBar?.script?.uiStats;
    if (uiStats && typeof uiStats.setValue === 'function') {
        const current = typeof uiStats.value === 'number' ? uiStats.value : 0;
        uiStats.setValue(current + this.pointsPerSecond * dt);
    }
};


// --- Rest Stop ---

var { createScript } = pc;

const RestScript = createScript('restArea');

RestScript.attributes.add('p1Entity', { type: 'entity' });
RestScript.attributes.add('p2Entity', { type: 'entity' });
RestScript.attributes.add('p1StatsBarEntity', { type: 'entity' });
RestScript.attributes.add('p2StatsBarEntity', { type: 'entity' });
RestScript.attributes.add('pointsPerSecond', { type: 'number', default: 0.5 });

RestScript.prototype.initialize = function () {
    this.p1Resting = false;
    this.p2Resting = false;

    if (this.entity.collision) {
        this.entity.collision.on('triggerenter', this.onTriggerEnter, this);
        this.entity.collision.on('triggerleave', this.onTriggerLeave, this);
    }

    this.on('destroy', this.destroy, this);
};

RestScript.prototype._addProgress = function (statsBarEntity, dt) {
    const uiStats = statsBarEntity?.script?.uiStats;
    if (!uiStats || typeof uiStats.setValue !== 'function') return;

    const current = typeof uiStats.value === 'number' ? uiStats.value : 0;
    const next = current + this.pointsPerSecond * dt;
    uiStats.setValue(next);
}

RestScript.prototype.onTriggerEnter = function (otherEntity) {
    if (otherEntity === this.p1Entity || otherEntity.tags.has('player1')) {
        this.p1Resting = true;
    } else if (otherEntity === this.p2Entity || otherEntity.tags.has('player2')) {
        this.p2Resting = true;
    }
};

RestScript.prototype.onTriggerLeave = function (otherEntity) {
    if (otherEntity === this.p1Entity || otherEntity.tags.has('player1')) {
        this.p1Resting = false;
    } else if (otherEntity === this.p2Entity || otherEntity.tags.has('player2')) {
        this.p2Resting = false;
    }
};

RestScript.prototype.update = function (dt) {
    if (this.p1Resting) {
        this._addProgress(this.p1StatsBarEntity, dt);
    }
    if (this.p2Resting) {
        this._addProgress(this.p2StatsBarEntity, dt);
    }
};

RestScript.prototype.destroy = function ()  {
    if (this.entity.collision) {
        this.entity.collision.off('triggerenter', this.onTriggerEnter, this);
        this.entity.collision.off('triggerleave', this.onTriggerLeave, this);
    }
}

// --- ANIMAL SCRIPT ---
// might use this as a general script for all playanim objects
//export class Animal extends Script{
class Animal{
	// Attributes show up in the PlayCanvas Editor Inspector
    static get attributes() {
        return {
            petText: { type: 'string', default: '[E] to pet' },
            addStamina: { type: 'number', default: 5}
        };
    }

    /**
     * @private
     * @type {string}
     */
    petText;

	initialize() {
        
    }

    message() {
        return this.petText;
    }

	interact() {
        // animate door here;
        // Restore stamina on player;
        // player.addStamina(this.staminaRestore);
       
    }
}	
Animal.scriptName = 'animal';

function useItem(item) {
    // Check if 'item' exists and has an 'interact' function
    if (item && typeof item.interact === 'function') {
        item.interact();
    } else {
        console.log('Cannot interact with this object');
    }
}