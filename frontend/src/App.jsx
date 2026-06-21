import { useEffect, useRef, useState } from "react";
import client from "./api/client";
import "./App.css";

const USERS = Array.from({ length: 10 }, (_, index) => `user_${index + 1}`);

const SLIDER_MIN = 0;
const SLIDER_MAX = 899;
const SLIDER_DEFAULT = 0;
const RATING_DIMENSIONS = [
  {
    key: "valence",
    sliderKey: "valenceSlider",
    label: "Valence",
    leftLabel: "不快",
    rightLabel: "快",
    leftIcon: "😟",
    rightIcon: "😄",
    showIcons: true,
  },
  {
    key: "arousal",
    sliderKey: "arousalSlider",
    label: "Arousal",
    leftLabel: "落ち着く",
    rightLabel: "活発",
    leftIcon: "😴",
    rightIcon: "😲",
    showIcons: true,
  },
];

function sliderToScore(sliderValue) {
  const score = 1 + (Number(sliderValue) / SLIDER_MAX) * 8;
  return Number(score.toFixed(2));
}

function scoreToSlider(score) {
  const normalized = ((Number(score) - 1) / 8) * SLIDER_MAX;
  return Math.min(SLIDER_MAX, Math.max(SLIDER_MIN, Math.round(normalized)));
}

function getDraftKey(userId, musicFile) {
  return `${userId}::${musicFile}`;
}

function createDefaultDraft() {
  return RATING_DIMENSIONS.reduce((draft, dimension) => {
    draft[dimension.sliderKey] = SLIDER_DEFAULT;
    return draft;
  }, {});
}

function getPreviousPosition(userIndex, musicIndex, musicLength) {
  if (musicLength === 0 || musicIndex < 0) {
    return null;
  }

  if (musicIndex > 0) {
    return { userIndex, musicIndex: musicIndex - 1 };
  }

  if (userIndex > 0) {
    return { userIndex: userIndex - 1, musicIndex: musicLength - 1 };
  }

  return null;
}

function getNextPosition(userIndex, musicIndex, musicLength) {
  if (musicLength === 0 || musicIndex < 0) {
    return null;
  }

  if (musicIndex < musicLength - 1) {
    return { userIndex, musicIndex: musicIndex + 1 };
  }

  if (userIndex < USERS.length - 1) {
    return { userIndex: userIndex + 1, musicIndex: 0 };
  }

  return null;
}

function getProgressLabel(userIndex, musicIndex) {
  return `${userIndex + 1}-${musicIndex + 1}`;
}

function getUserLabel(userIndex) {
  return `User ${userIndex + 1}`;
}

function App() {
  const [currentUserIndex, setCurrentUserIndex] = useState(0);
  const [currentMusicIndex, setCurrentMusicIndex] = useState(0);
  const [musicFiles, setMusicFiles] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef(null);

  const currentUserId = USERS[currentUserIndex];
  const currentMusicFile = musicFiles[currentMusicIndex] ?? "";
  const draftKey = getDraftKey(currentUserId, currentMusicFile);
  const currentDraft = drafts[draftKey] ?? createDefaultDraft();
  const currentScores = RATING_DIMENSIONS.reduce((scores, dimension) => {
    scores[dimension.key] = sliderToScore(currentDraft[dimension.sliderKey]);
    return scores;
  }, {});
  const previousPosition = getPreviousPosition(currentUserIndex, currentMusicIndex, musicFiles.length);
  const nextPosition = getNextPosition(currentUserIndex, currentMusicIndex, musicFiles.length);
  const musicFilePath = currentMusicFile ? `/wav/${currentMusicFile}` : "";

  useEffect(() => {
    let isMounted = true;

    async function loadInitialData() {
      try {
        const [musicFilesResponse, ...annotationsResults] = await Promise.all([
          client.get("/music-files"),
          ...USERS.map((userId) => client.get(`/annotations/${userId}`)),
        ]);

        if (!isMounted) {
          return;
        }

        const availableMusicFiles = musicFilesResponse.data || [];
        setMusicFiles(availableMusicFiles);

        const nextDrafts = {};
        const annotationsList = annotationsResults.map((response, index) => [USERS[index], response.data]);

        for (const [userId, annotations] of annotationsList) {
          for (const annotation of annotations) {
            nextDrafts[getDraftKey(userId, annotation.music_file)] = RATING_DIMENSIONS.reduce(
              (draft, dimension) => {
                draft[dimension.sliderKey] = scoreToSlider(annotation[dimension.key] ?? 1);
                return draft;
              },
              {},
            );
          }
        }

        setDrafts(nextDrafts);
      } catch (error) {
        console.error(error);
        if (isMounted) {
          setMessage("保存済みデータの読み込みに失敗しました。");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadInitialData();

    return () => {
      isMounted = false;
    };
  }, []);

  function updateCurrentDraft(field, value) {
    setDrafts((prev) => ({
      ...prev,
      [draftKey]: {
        ...(prev[draftKey] ?? createDefaultDraft()),
        [field]: value,
      },
    }));
  }

  function moveToPosition(position) {
    setCurrentUserIndex(position.userIndex);
    setCurrentMusicIndex(position.musicIndex);
    setIsPlaying(false);
  }

  function handleUserSelect(event) {
    setMessage("");
    setCurrentUserIndex(Number(event.target.value));
    setIsPlaying(false);
  }

  function handleMusicSelect(event) {
    setMessage("");
    setCurrentMusicIndex(Number(event.target.value));
    setIsPlaying(false);
  }

  function handlePlayPause() {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current.play();
        setIsPlaying(true);
      }
    }
  }

  function handleAudioEnded() {
    setIsPlaying(false);
  }

  async function handleNext() {
    if (isSubmitting || !currentMusicFile) {
      return;
    }

    try {
      setIsSubmitting(true);
      setMessage("");

      await client.post("/annotations", {
        user_id: currentUserId,
        music_file: currentMusicFile,
        ...currentScores,
      });

      if (nextPosition) {
        moveToPosition(nextPosition);
        setMessage("自動保存しました。");
        return;
      }

      setMessage("最後の項目です。必要なら戻って修正できます。");
    } catch (error) {
      console.error(error);
      setMessage("保存に失敗しました。FastAPI が起動しているか確認してください。");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleBack() {
    if (!previousPosition || isSubmitting) {
      return;
    }

    setMessage("");
    moveToPosition(previousPosition);
  }

  if (isLoading) {
    return (
      <main className="app-shell">
        <section className="panel player-panel loading-panel">
          <p>データを読み込んでいます...</p>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand-mark" aria-hidden="true">
          ↔
        </div>
        <div className="brand-copy">
          <p className="brand-title">Music V/A Player</p>
          <p className="brand-subtitle">Annotation Session</p>
        </div>
        <label className="select-field topbar-select">
          <span>User</span>
          <select value={currentUserIndex} onChange={handleUserSelect} disabled={isSubmitting}>
            {USERS.map((userId, index) => (
              <option value={index} key={userId}>
                {getUserLabel(index)}
              </option>
            ))}
          </select>
        </label>
        <label className="select-field topbar-select">
          <span>Music</span>
          <select value={currentMusicIndex} onChange={handleMusicSelect} disabled={isSubmitting || musicFiles.length === 0}>
            {musicFiles.map((musicFile, index) => (
              <option value={index} key={musicFile}>
                {musicFile}
              </option>
            ))}
          </select>
        </label>
        <div className="status-pill">Progress {getProgressLabel(currentUserIndex, currentMusicIndex)}</div>
      </header>

      <section className="panel player-panel">
        <div className="player-meta">
          <div>
            <p className="track-number">{musicFiles.length > 0 ? `${currentMusicIndex + 1}. ${currentMusicFile}` : "No music files found"}</p>
            <p className="track-user">{getUserLabel(currentUserIndex)} をアノテーション中</p>
          </div>
        </div>

        <div className="transport-row">
          <button
            type="button"
            className="ghost-button"
            onClick={handleBack}
            disabled={!previousPosition || isSubmitting}
          >
            戻る
          </button>
          <button
            type="button"
            className="play-button"
            onClick={handlePlayPause}
            disabled={isSubmitting}
          >
            {isPlaying ? "⏸ 一時停止" : "▶ 再生"}
          </button>
          <audio ref={audioRef} src={musicFilePath} onEnded={handleAudioEnded} />
          <button
            type="button"
            className="play-button"
            onClick={handleNext}
            disabled={isSubmitting}
          >
            {isSubmitting ? "保存中..." : "次へ"}
          </button>
        </div>

        <div className="progress-strip">
          <span>{USERS[0]}</span>
          <div className="progress-line" />
          <span>{USERS[USERS.length - 1]}</span>
        </div>

        <p className="helper-text">
          「次へ」で自動保存します。各ユーザーの最後まで進むと次のユーザーに切り替わります。
        </p>
      </section>

      <section className="panel affective-panel">
        <div className="section-heading">
          <h1>Music V/A Ratings</h1>
          <p>「次へ」で自動保存</p>
        </div>

        {RATING_DIMENSIONS.map((dimension) => {
          const value = currentDraft[dimension.sliderKey];
          const score = sliderToScore(value);
          return (
            <div className="slider-card" key={dimension.key}>
              <div className={`slider-copy ${dimension.showIcons ? "" : "slider-copy-no-icons"}`}>
                {dimension.showIcons ? <div className="emoji-badge">{dimension.leftIcon}</div> : null}
                <div className="slider-labels">
                  <div className="label-row">
                    <h2>{dimension.label}</h2>
                    <span>{score.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={SLIDER_MIN}
                    max={SLIDER_MAX}
                    step="1"
                    value={value}
                    onChange={(event) => updateCurrentDraft(dimension.sliderKey, Number(event.target.value))}
                    disabled={isSubmitting}
                  />
                  <div className="range-caption">
                    <span>1.00</span>
                    <span>9.00</span>
                  </div>
                  <div className="axis-glow" aria-hidden="true" />
                </div>
                {dimension.showIcons ? <div className="emoji-badge">{dimension.rightIcon}</div> : null}
              </div>
            </div>
          );
        })}

        {message ? <p className="status-message">{message}</p> : null}
      </section>
    </main>
  );
}

export default App;
