import { Script, Entity } from 'playcanvas';

export class endingController extends Script {
    static scriptName = "GameEndsTrigger";

    /**
     * @attribute
     * @title Game Time Entity
     * @type {Entity}
     */
    gameTimeEntity = null;
    
    /**
     * @attribute
     * @title Win Text (Player 1)
     * @type {Entity}
     */
    winTextPlayer1 = null;  
    
    /**
     * @attribute
     * @title Win Text (Player 2)
     * @type {Entity}
     */
    winTextPlayer2 = null;  // maybe dont want hm, maybe just confetti spray

    /**
     * @attribute
     * @title Credits Scene Name
     * @type {string}
     */
    creditsSceneName = "Credits";

    /**
     * @attribute
     * @title Delay before Credits (seconds)
     * @type {number}
     */
    delaySeconds = 3;

    /**
     * @attribute
     * @title Player 1 Tag
     * @type {string}
     */
    player1Tag = 'player1';

    /**
     * @attribute
     * @title Player 2 Tag
     * @type {string}
     */
    player2Tag = 'player2';


    initialize() {
        try {
            this.hasEnded = false;
            this.player1Finished = false;
            this.player2Finished = false;
            this.finishTimerId = null;
            this.allFinishedTriggered = false;

            this.winnerId = null;
            this.finishOrder = [];  // create finish order, cuz ordered list

            if (this.winTextPlayer1 && this.winTextPlayer2){
                this.winTextPlayer1.enabled = false;
                this.winTextPlayer2.enabled = false;
            }

            this.onClockEnd = () => {
                if (this.hasEnded) return;
                this.hasEnded = true;

                this.app.fire('game:endCutscene', {
                    winnerId: this.winnerId,
                    finishOrder: [...this.finishOrder],
                });
            }
            
            // Secret Manual End (P)
            this.onManualEnd = (isPressed) => {
                if (!isPressed || this.hasEnded) return;     // if this.hasEnded is true, then ignore
                if (!this.player1Finished) {
                    this.handlePlayer1Finish(null);
                } else if (!this.player2Finished) {
                    this.handlePlayer2Finish(null);
                }
            }

            // Event Listeners
            this.app.on ('end', this.onManualEnd);
            this.app.on ('game:clockEnd', this.onClockEnd);
            if (this.entity.collision) {
                this.entity.collision.on('triggerenter', this.onTriggerEnter, this);
            }
        }
        catch (e) {
            console.warn ("Something was missing", e);
        }
    }

    onTriggerEnter(otherEntity) {
        console.log ("onTriggerEnter")

        // Once 8:30 AM has hit, ignore further finish triggers
        if (this.hasEnded) return;

        if (otherEntity.tags.has(this.player1Tag) && !this.player1Finished) {
            this.handlePlayer1Finish(otherEntity);
        } else if (otherEntity.tags.has(this.player2Tag) && !this.player2Finished) {
            this.handlePlayer2Finish(otherEntity);
        }
    }

    recordFinish(playerId, playerEntity) {
        if (this.winnerId === null) {
            this.winnerId = playerId;
        }
        this.finishOrder.push({
            playerId,
            entityName: playerEntity?.name ?? null,
            timeMs: performance.now()
        });
    }

    handlePlayer1Finish(playerEntity) {
        console.log ("Player 1 Reached!")
        this.player1Finished = true;

        if (this.winTextPlayer1) {
            this.winTextPlayer1.enabled = true;
        }

        // Fire event for classroom confetti / player particles (handled elsewhere)
        this.app.fire('game:player1ReachedEnd', {
            playerId: 'player1',
            playerEntity,
            winnerId: this.winnerId
        });
        this.checkAllFinished();
    }

    handlePlayer2Finish(playerEntity) {
        console.log ("Player 2 Reached!")
        this.player2Finished = true;

        if (this.winTextPlayer2) {
            this.winTextPlayer2.enabled = true;
        }

        this.app.fire('game:player2ReachedEnd', {
            playerId: 'player2',
            playerEntity,
            winnerId: this.winnerId
        });
        this.checkAllFinished();
    }

    // both players reached
    checkAllFinished() {
        if (this.hasEnded || this.allFinishedTriggered) return;

        if (this.player1Finished && this.player2Finished) {
            this.allFinishedTriggered = true;
            console.log("All Players Reached! Waiting before ending round...");

            const delayMs = Math.max(0, this.delaySeconds) * 1000;

            this.finishTimerId = setTimeout(() => {
                this.finishTimerId = null;
                if (this.hasEnded) return;

                if (this.winTextPlayer1) {
                    this.winTextPlayer1.enabled = false;
                }
                if (this.winTextPlayer2) {
                    this.winTextPlayer2.enabled = false;
                }

                this.hasEnded = true;

                // Broadcast winner data right before ending the round / loading cutscene
                this.app.fire('game:endCutsceneData', {
                    winnerId: this.winnerId,
                    finishOrder: [...this.finishOrder],
                    reason: 'allFinished'
                });

                const gameTimeScript = this.gameTimeEntity?.script?.gameTime;
                if (gameTimeScript && typeof gameTimeScript.endRoundNow === 'function') {
                    gameTimeScript.endRoundNow();
                } else {
                    console.warn('[GameEndsTrigger] gameTimeEntity is missing or does not have script "gameTime".');
                }
            }, delayMs);
        }
    }

    destroy() {
        this.app.off('end', this.onManualEnd);
        this.app.off('game:clockEnd', this.onClockEnd);
        if (this.entity.collision) {
            this.entity.collision.off('triggerenter', this.onTriggerEnter, this);
        }
        if (this.finishTimerId !== null) {
            clearTimeout(this.finishTimerId);
            this.finishTimerId = null;
        }
    }

}