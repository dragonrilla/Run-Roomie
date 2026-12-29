import { Script } from 'playcanvas';

/**
 * The {@link https://api.playcanvas.com/classes/Engine.Script.html | Script} class is
 * the base class for all PlayCanvas scripts. Learn more about writing scripts in the
 * {@link https://developer.playcanvas.com/user-manual/scripting/ | scripting guide}.
 */
export class SceneManager extends Script {

    static scriptName = 'sceneManager';

    /**
     * The name of the scene to load.
     * @attribute
     * @title Scene Name
     * @type {string}
     */
    sceneName = '';

    /**
     * Called when the script is about to run for the first time.
     */
    initialize() {
        this.entity.button.once('click', () => {
            this.app.scenes.changeScene(this.sceneName);
        });
    }
}

    /*loadCreditsScene() {
        this.app.fire('game:endCredits');
        if (this.creditsSceneName) {
            this.app.scenes.changeScene(this.creditsSceneName);
        }
    }/*

    /*loadGameScene() {
        this.app.fire('game:endCredits');
        if (this.creditsSceneName) {
            this.app.scenes.changeScene(this.creditsSceneName);
        }
    }/*

    /*loadMainMenu() {
        this.app.fire('game:endCredits');
        if (this.creditsSceneName) {
            this.app.scenes.changeScene(this.creditsSceneName);
        }
    }*/


    
