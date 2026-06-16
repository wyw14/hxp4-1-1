import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';

interface PlayerProfile {
  highScore: number;
  lastScore: number;
  lastPlayed: string;
}

interface PlayersData {
  players: Record<string, PlayerProfile>;
}

const app = express();
const PORT = 42001;
const DATA_FILE = path.join(process.cwd(), 'server', 'data', 'scores.json');

app.use(cors());
app.use(express.json());

const readPlayersData = (): PlayersData => {
  const raw = fs.readFileSync(DATA_FILE, 'utf-8');
  const data = JSON.parse(raw);
  if (!data.players) {
    return { players: {} };
  }
  return data as PlayersData;
};

const writePlayersData = (data: PlayersData): void => {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
};

const getNowISO = (): string => {
  return new Date().toISOString();
};

app.get('/api/highscore', (_req, res) => {
  try {
    const data = readPlayersData();
    let globalHigh = 0;
    for (const name of Object.keys(data.players)) {
      if (data.players[name].highScore > globalHigh) {
        globalHigh = data.players[name].highScore;
      }
    }
    res.json({ highScore: globalHigh });
  } catch (error) {
    res.status(500).json({ error: '读取分数失败' });
  }
});

app.post('/api/highscore', (req, res) => {
  try {
    const { score } = req.body as { score?: number };

    if (typeof score !== 'number' || score < 0) {
      return res.status(400).json({ error: '无效的分数' });
    }

    const data = readPlayersData();
    let globalHigh = 0;
    for (const name of Object.keys(data.players)) {
      if (data.players[name].highScore > globalHigh) {
        globalHigh = data.players[name].highScore;
      }
    }

    if (score > globalHigh) {
      res.json({ highScore: score, isNewRecord: true });
    } else {
      res.json({ highScore: globalHigh, isNewRecord: false });
    }
  } catch (error) {
    res.status(500).json({ error: '保存分数失败' });
  }
});

app.get('/api/players', (_req, res) => {
  try {
    const data = readPlayersData();
    const playerList = Object.entries(data.players).map(([name, profile]) => ({
      name,
      ...profile,
    }));
    playerList.sort((a, b) => b.highScore - a.highScore);
    res.json({ players: playerList });
  } catch (error) {
    res.status(500).json({ error: '读取玩家列表失败' });
  }
});

app.get('/api/players/:name', (req, res) => {
  try {
    const { name } = req.params;
    const data = readPlayersData();
    const player = data.players[name];

    if (!player) {
      return res.status(404).json({ error: '玩家不存在' });
    }

    res.json({ name, ...player });
  } catch (error) {
    res.status(500).json({ error: '读取玩家档案失败' });
  }
});

app.post('/api/players', (req, res) => {
  try {
    const { name } = req.body as { name?: string };

    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: '无效的昵称' });
    }

    const trimmedName = name.trim();
    const data = readPlayersData();

    if (data.players[trimmedName]) {
      return res.status(409).json({ error: '昵称已存在' });
    }

    data.players[trimmedName] = {
      highScore: 0,
      lastScore: 0,
      lastPlayed: getNowISO(),
    };

    writePlayersData(data);

    res.json({
      name: trimmedName,
      ...data.players[trimmedName],
    });
  } catch (error) {
    res.status(500).json({ error: '创建玩家失败' });
  }
});

app.post('/api/players/:name/score', (req, res) => {
  try {
    const { name } = req.params;
    const { score } = req.body as { score?: number };

    if (typeof score !== 'number' || score < 0) {
      return res.status(400).json({ error: '无效的分数' });
    }

    const data = readPlayersData();

    if (!data.players[name]) {
      return res.status(404).json({ error: '玩家不存在' });
    }

    const isNewRecord = score > data.players[name].highScore;

    data.players[name].lastScore = score;
    data.players[name].lastPlayed = getNowISO();
    if (isNewRecord) {
      data.players[name].highScore = score;
    }

    writePlayersData(data);

    res.json({
      name,
      highScore: data.players[name].highScore,
      lastScore: data.players[name].lastScore,
      lastPlayed: data.players[name].lastPlayed,
      isNewRecord,
    });
  } catch (error) {
    res.status(500).json({ error: '保存分数失败' });
  }
});

app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
});
