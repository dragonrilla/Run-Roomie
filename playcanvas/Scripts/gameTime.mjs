// must remove UI layer from player camera
// add UI Camera - all ui elements is on this screen instead

import { Script, Entity } from 'playcanvas';

export class GameTimeController {
    constructor(app, options) {
        this.app = app;
        this.clockTextElement = options.clockTextEntity?.element ?? null;
        this.endTextEntity = options.endTextEntity ?? null;
        this.creditsSceneName = options.creditsSceneName ?? "Credits";
        this.cutsceneEntity = options.cutsceneEntity ?? null;
        this.creditsDelaySeconds = options.creditsDelaySeconds ?? 3;
        this.timeInterval = options.timeInterval ?? 1;

        this.currentMinutes = options.startMinutes ?? 360; // Default 6:00 AM
        this.targetMinutes = options.targetMinutes ?? 510; // Default 8:30 AM

        this.lastDisplayedMinute = -1;
        this.isPaused = false;
        this.isGameOver = false;
        this.creditsTimerId = null;
    }

    updateTime(dt) {
        if (this.isGameOver || this.isPaused) return;

        // Clamp huge dt spikes (e.g., when switching browser tabs)
        const clampedDt = Math.min(dt, 0.1);

        if (this.currentMinutes < this.targetMinutes) {
            this.currentMinutes += this.timeInterval * clampedDt;
            this.updateClockUI();
        } else {
            this.currentMinutes = this.targetMinutes;
            this.updateClockUI();
            this.triggerTimeEnd();
        }
    }

    updateClockUI() {
        if (!this.clockTextElement) return;

        const totalMins = Math.floor(this.currentMinutes);
        if (totalMins === this.lastDisplayedMinute) return;
        this.lastDisplayedMinute = totalMins;

        const hours24 = Math.floor(totalMins / 60) % 24;
        const minutes = totalMins % 60;
        const period = hours24 >= 12 ? 'PM' : 'AM';
        const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
        const paddedMinutes = minutes < 10 ? `0${minutes}` : `${minutes}`;

        this.clockTextElement.text = `${hours12}:${paddedMinutes} ${period}`;
    }

    setPaused(paused) {
        this.isPaused = paused;
    }

    stopClock() {
        this.isGameOver = true;
    }

    triggerTimeEnd() {
        if (this.isGameOver) return;
        this.isGameOver = true;

        // show Game Ends text
        if (this.endTextEntity) {
            this.endTextEntity.enabled = true;
        }

        // Optional cutscene trigger if assigned
        if (this.cutsceneEntity) {
            this.cutsceneEntity.enabled = true;
        }

        // Notify Listensers
        this.app.fire('game:timeEnded');
        this.app.fire('game:endingCutscene');

        // delay
        const delayMs = Math.max(0, this.creditsDelaySeconds) * 1000;
        this.clearCreditsTimer();
        this.creditsTimerId = setTimeout(() => {
            this.creditsTimerId = null;
            //sceneManager.loadCreditsScene();
            this.loadCreditsScene();
        }, delayMs);
    }

    loadCreditsScene() {
        this.app.fire('game:endCredits');
        if (this.creditsSceneName) {
            this.app.scenes.changeScene(this.creditsSceneName);
        }
    }

    clearCreditsTimer() {
        if (this.creditsTimerId !== null) {
            clearTimeout(this.creditsTimerId);
            this.creditsTimerId = null;
        }
    }

    destroy() {
        this.clearCreditsTimer();
    }
}

export class GameTime extends Script {
    static scriptName = 'gameTime';

    /**
     * @attribute
     * @title Clock Text UI
     * @type {Entity}
     */
    clockTextEntity = null;

    /**
     * @attribute
     * @title End Text Entity
     * @type {Entity}
     */
    endTextEntity = null;

    /**
     * @attribute
     * @title Credits Scene Name
     * @type {string}
     */
    creditsSceneName = "Credits";

    /**
     * @attribute
     * @title Ending Cutscene Entity
     * @type {Entity}
     */
    cutsceneEntity = null;

    /**
     * @attribute
     * @title Credits Delay (Seconds)
     * @type {number}
     */
    creditsDelaySeconds = 3;

    /**
     * @attribute
     * @title Start Time (Total Minutes)
     * @type {number}
     */
    startMinutes = 360; // 6:00 AM

    /**
     * @attribute
     * @title End Time (Total Minutes)
     * @type {number}
     */
    targetMinutes = 510; // 8:30 AM

    /**
     * @attribute
     * @title Minutes Per Real Second
     * @type {number}
     */
    timeInterval = 1;

    initialize() {
        if (this.endTextEntity) {
            this.endTextEntity.enabled = false;
        }
        
        this.controller = new GameTimeController(this.app, {
            clockTextEntity: this.clockTextEntity,
            endTextEntity: this.endTextEntity,
            creditsSceneName: this.creditsSceneName,
            cutsceneEntity: this.cutsceneEntity,
            creditsDelaySeconds: this.creditsDelaySeconds,
            startMinutes: this.startMinutes,
            targetMinutes: this.targetMinutes,
            timeInterval: this.timeInterval
            
        });

        this.controller.updateClockUI();

        // Global event listeners so any script can pause or stop the clock
        this.onPause = (paused) => this.controller.setPaused(paused);
        this.onStop = () => this.controller.stopClock();

        this.app.on('game:pauseTime', this.onPause);
        this.app.on('game:stopTime', this.onStop);
    }

    endRoundNow() {
        if (this.controller) {
            this.controller.triggerTimeEnd();
        }
    }

    update(dt) {
        this.controller.updateTime(dt);
    }

    destroy() {
        // Clean up event listeners when entity/scene is destroyed
        this.app.off('game:pauseTime', this.onPause);
        this.app.off('game:stopTime', this.onStop);
        if (this.controller) {
            this.controller.destroy();
        }
    }
}