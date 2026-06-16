type Color = 'red' | 'yellow' | 'blue' | 'green';

const COLORS: Color[] = ['red', 'yellow', 'blue', 'green'];

interface PlayerProfile {
  name: string;
  highScore: number;
  lastScore: number;
  lastPlayed: string;
}

interface PlayersListResponse {
  players: PlayerProfile[];
}

interface SaveScoreResponse {
  name: string;
  highScore: number;
  lastScore: number;
  lastPlayed: string;
  isNewRecord: boolean;
}

class ColorMemoryGame {
  private sequence: Color[] = [];
  private playerIndex: number = 0;
  private isPlaying: boolean = false;
  private isShowingSequence: boolean = false;
  private level: number = 0;
  private currentPlayer: PlayerProfile | null = null;

  private readonly buttons: NodeListOf<HTMLButtonElement>;
  private readonly startBtn: HTMLButtonElement;
  private readonly currentLevelEl: HTMLElement;
  private readonly highScoreEl: HTMLElement;
  private readonly lastScoreEl: HTMLElement;
  private readonly gameStatusEl: HTMLElement;
  private readonly playerSelectScreen: HTMLElement;
  private readonly gameScreen: HTMLElement;
  private readonly playerListEl: HTMLElement;
  private readonly playerNameEl: HTMLElement;
  private readonly newPlayerNameInput: HTMLInputElement;
  private readonly createPlayerBtn: HTMLButtonElement;
  private readonly createErrorEl: HTMLElement;
  private readonly changePlayerBtn: HTMLButtonElement;

  private readonly lightOnDuration: number = 600;
  private readonly lightOffDuration: number = 300;

  constructor() {
    this.buttons = document.querySelectorAll('.color-btn');
    this.startBtn = document.getElementById('start-btn') as HTMLButtonElement;
    this.currentLevelEl = document.getElementById('current-level') as HTMLElement;
    this.highScoreEl = document.getElementById('high-score') as HTMLElement;
    this.lastScoreEl = document.getElementById('last-score') as HTMLElement;
    this.gameStatusEl = document.getElementById('game-status') as HTMLElement;
    this.playerSelectScreen = document.getElementById('player-select-screen') as HTMLElement;
    this.gameScreen = document.getElementById('game-screen') as HTMLElement;
    this.playerListEl = document.getElementById('player-list') as HTMLElement;
    this.playerNameEl = document.getElementById('player-name') as HTMLElement;
    this.newPlayerNameInput = document.getElementById('new-player-name') as HTMLInputElement;
    this.createPlayerBtn = document.getElementById('create-player-btn') as HTMLButtonElement;
    this.createErrorEl = document.getElementById('create-error') as HTMLElement;
    this.changePlayerBtn = document.getElementById('change-player-btn') as HTMLButtonElement;

    this.init();
  }

  private async init(): Promise<void> {
    this.setupEventListeners();
    await this.loadPlayerList();
  }

  private setupEventListeners(): void {
    this.startBtn.addEventListener('click', () => this.startGame());

    this.buttons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const color = (e.target as HTMLButtonElement).dataset.color as Color;
        this.handlePlayerInput(color);
      });
    });

    this.createPlayerBtn.addEventListener('click', () => this.handleCreatePlayer());
    this.newPlayerNameInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        this.handleCreatePlayer();
      }
    });

    this.changePlayerBtn.addEventListener('click', () => this.showPlayerSelect());
  }

  private async loadPlayerList(): Promise<void> {
    try {
      const response = await fetch('/api/players');
      const data = await response.json() as PlayersListResponse;
      this.renderPlayerList(data.players);
    } catch (error) {
      console.error('获取玩家列表失败:', error);
      this.playerListEl.innerHTML = '<p class="empty-text">加载失败，请刷新重试</p>';
    }
  }

  private renderPlayerList(players: PlayerProfile[]): void {
    if (players.length === 0) {
      this.playerListEl.innerHTML = '<p class="empty-text">暂无玩家，请先创建新玩家</p>';
      return;
    }

    const html = players.map((player, index) => `
      <div class="player-card" data-name="${player.name}">
        <div class="player-card-header">
          <span class="player-rank">#${index + 1}</span>
          <span class="player-card-name">${player.name}</span>
        </div>
        <div class="player-card-stats">
          <span>最高: ${player.highScore}关</span>
          <span>上次: ${player.lastScore}关</span>
        </div>
      </div>
    `).join('');

    this.playerListEl.innerHTML = html;

    this.playerListEl.querySelectorAll('.player-card').forEach(card => {
      card.addEventListener('click', () => {
        const name = card.getAttribute('data-name');
        if (name) {
          this.selectPlayer(name);
        }
      });
    });
  }

  private async handleCreatePlayer(): Promise<void> {
    const name = this.newPlayerNameInput.value.trim();

    if (!name) {
      this.showCreateError('请输入昵称');
      return;
    }

    if (name.length > 20) {
      this.showCreateError('昵称不能超过20个字符');
      return;
    }

    try {
      this.createErrorEl.textContent = '';
      this.createPlayerBtn.disabled = true;

      const response = await fetch('/api/players', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name }),
      });

      if (response.status === 409) {
        const data = await response.json();
        this.showCreateError(data.error || '昵称已存在');
        return;
      }

      if (!response.ok) {
        throw new Error('创建失败');
      }

      const player = await response.json() as PlayerProfile;
      this.newPlayerNameInput.value = '';
      await this.loadPlayerList();
      this.selectPlayer(player.name);
    } catch (error) {
      console.error('创建玩家失败:', error);
      this.showCreateError('创建失败，请重试');
    } finally {
      this.createPlayerBtn.disabled = false;
    }
  }

  private showCreateError(msg: string): void {
    this.createErrorEl.textContent = msg;
  }

  private async selectPlayer(name: string): Promise<void> {
    try {
      const response = await fetch(`/api/players/${encodeURIComponent(name)}`);
      if (!response.ok) {
        throw new Error('玩家不存在');
      }
      const player = await response.json() as PlayerProfile;
      this.currentPlayer = player;
      this.showGameScreen();
    } catch (error) {
      console.error('选择玩家失败:', error);
    }
  }

  private showPlayerSelect(): void {
    this.currentPlayer = null;
    this.playerSelectScreen.classList.remove('hidden');
    this.gameScreen.classList.add('hidden');
    this.loadPlayerList();
  }

  private showGameScreen(): void {
    if (!this.currentPlayer) return;

    this.playerSelectScreen.classList.add('hidden');
    this.gameScreen.classList.remove('hidden');
    this.playerNameEl.textContent = this.currentPlayer.name;
    this.highScoreEl.textContent = this.currentPlayer.highScore.toString();
    this.lastScoreEl.textContent = this.currentPlayer.lastScore.toString();
    this.currentLevelEl.textContent = '0';
    this.showStatus('点击开始按钮开始游戏');
  }

  private startGame(): void {
    if (!this.currentPlayer) return;

    this.sequence = [];
    this.playerIndex = 0;
    this.level = 0;
    this.isPlaying = true;
    this.currentLevelEl.textContent = '0';

    this.setButtonsDisabled(true);
    this.startBtn.disabled = true;

    this.showStatus('游戏开始！', 'playing');
    this.nextRound();
  }

  private nextRound(): void {
    this.level++;
    this.currentLevelEl.textContent = this.level.toString();
    this.playerIndex = 0;

    const randomColor = COLORS[Math.floor(Math.random() * COLORS.length)];
    this.sequence.push(randomColor);

    this.showStatus(`第 ${this.level} 关 - 记住序列`, 'playing');
    this.showSequence();
  }

  private async showSequence(): Promise<void> {
    this.isShowingSequence = true;
    this.setButtonsDisabled(true);

    await this.delay(500);

    for (let i = 0; i < this.sequence.length; i++) {
      const color = this.sequence[i];
      await this.lightUpButton(color);

      if (i < this.sequence.length - 1) {
        await this.delay(this.lightOffDuration);
      }
    }

    this.isShowingSequence = false;
    this.setButtonsDisabled(false);
    this.showStatus('请按顺序点击按钮', 'playing');
  }

  private async lightUpButton(color: Color): Promise<void> {
    const button = this.getButtonByColor(color);
    if (!button) return;

    button.classList.add('active');
    await this.delay(this.lightOnDuration);
    button.classList.remove('active');
  }

  private getButtonByColor(color: Color): HTMLButtonElement | null {
    return document.querySelector(`.color-btn[data-color="${color}"]`);
  }

  private async handlePlayerInput(color: Color): Promise<void> {
    if (!this.isPlaying || this.isShowingSequence) return;

    const expectedColor = this.sequence[this.playerIndex];
    const button = this.getButtonByColor(color);

    if (color === expectedColor) {
      button?.classList.add('correct');
      await this.delay(200);
      button?.classList.remove('correct');

      this.playerIndex++;

      if (this.playerIndex === this.sequence.length) {
        this.showStatus('正确！准备下一关...', 'success');
        this.setButtonsDisabled(true);
        await this.delay(1000);
        this.nextRound();
      }
    } else {
      button?.classList.add('wrong');
      await this.delay(500);
      button?.classList.remove('wrong');

      this.gameOver();
    }
  }

  private async gameOver(): Promise<void> {
    this.isPlaying = false;
    this.setButtonsDisabled(true);
    this.startBtn.disabled = false;

    const finalScore = this.level - 1;
    this.showStatus(`游戏结束！你完成了 ${finalScore} 关`, 'gameover');

    if (this.currentPlayer) {
      await this.savePlayerScore(finalScore);
    }
  }

  private async savePlayerScore(score: number): Promise<void> {
    if (!this.currentPlayer) return;

    try {
      const response = await fetch(`/api/players/${encodeURIComponent(this.currentPlayer.name)}/score`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ score }),
      });

      const data = await response.json() as SaveScoreResponse;
      this.currentPlayer.highScore = data.highScore;
      this.currentPlayer.lastScore = data.lastScore;
      this.currentPlayer.lastPlayed = data.lastPlayed;

      this.highScoreEl.textContent = data.highScore.toString();
      this.lastScoreEl.textContent = data.lastScore.toString();

      if (data.isNewRecord) {
        this.showStatus('🎉 新纪录！', 'success');
      }
    } catch (error) {
      console.error('保存分数失败:', error);
    }
  }

  private setButtonsDisabled(disabled: boolean): void {
    this.buttons.forEach(btn => {
      btn.disabled = disabled;
    });
  }

  private showStatus(message: string, type: 'playing' | 'gameover' | 'success' | '' = ''): void {
    this.gameStatusEl.textContent = message;
    this.gameStatusEl.className = 'game-status';
    if (type) {
      this.gameStatusEl.classList.add(type);
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

new ColorMemoryGame();
