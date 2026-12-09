'use client';

import { useState } from 'react';

import { questions } from '@/content/questions';
import { slideHref } from '@/content/slides';

function normalize(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('đ', 'd')
    .replaceAll('Đ', 'D')
    .toLocaleLowerCase('vi');
}

export function StudyQuestions() {
  const [query, setQuery] = useState('');
  const filtered = questions.filter((item) =>
    normalize(
      `${item.topic} ${item.question} ${item.shortAnswer} ${item.detail}`,
    ).includes(normalize(query)),
  );
  return (
    <section className="study-question-section" id="cau-hoi">
      <div className="study-section-heading">
        <div>
          <span className="section-marker">Chuẩn bị trao đổi</span>
          <h2>Nếu được hỏi sâu hơn</h2>
        </div>
        <span>{questions.length} câu hỏi</span>
      </div>
      <label className="study-search">
        Tìm chủ đề hoặc câu hỏi
        <input
          type="search"
          placeholder="Ví dụ: transaction, session, múi giờ…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <p className="search-result" role="status">
        {filtered.length} câu hỏi phù hợp
      </p>
      {filtered.length === 0 && (
        <div className="search-empty">
          <p>
            Chưa có câu hỏi phù hợp. Thử một từ ngắn hơn hoặc xem toàn bộ câu
            hỏi.
          </p>
          <button className="text-button" onClick={() => setQuery('')}>
            Xóa tìm kiếm
          </button>
        </div>
      )}
      <div className="question-list">
        {questions.map((item) => (
          <details
            className="study-question"
            key={item.question}
            hidden={!filtered.includes(item)}
          >
            <summary>
              <span>{item.topic}</span>
              <h3>{item.question}</h3>
              <span className="details-toggle" aria-hidden="true">
                +
              </span>
            </summary>
            <div className="question-answer">
              <strong className="short-answer">{item.shortAnswer}</strong>
              <p>{item.detail}</p>
              <h4>Đánh đổi và giới hạn</h4>
              <p>{item.tradeoff}</p>
              <p className="study-source">
                <span>Đối chiếu code</span>
                <code>{item.source}</code>
              </p>
              <a href={slideHref(item.appendix)} className="text-button">
                Mở phụ lục liên quan
              </a>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
