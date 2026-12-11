mod ai;

use std::io;

use ratatui::{
    crossterm::event::{self, Event, KeyCode, KeyEventKind},
    layout::{Constraint, Layout},
    style::Stylize,
    widgets::{Block, Paragraph, Wrap},
};

fn main() -> io::Result<()> {
    let mut input = String::new();
    let mut messages: Vec<String> = vec!["Welcome to wren! Press Esc to quit.".into()];

    ratatui::run(|terminal| {
        loop {
            terminal.draw(|frame| {
                let [header_area, msg_area, input_area] = Layout::vertical([
                    Constraint::Length(1),
                    Constraint::Fill(1),
                    Constraint::Length(3),
                ])
                .areas(frame.area());

                let history = messages.join("\n");
                let msg_box = Paragraph::new(history)
                    .wrap(Wrap { trim: false })
                    .block(Block::bordered().title(" wren ".cyan().bold()));
                frame.render_widget(msg_box, msg_area);

                let input_box =
                    Paragraph::new(input.as_str()).block(Block::bordered().title(" Prompt "));
                frame.render_widget(input_box, input_area);

                let msg_count = messages.len();
                let header_box = Paragraph::new(format!("Message count: {msg_count}"));

                frame.render_widget(header_box, header_area);
            })?;

            if let Event::Key(key) = event::read()?
                && key.kind == KeyEventKind::Press
            {
                match key.code {
                    KeyCode::Esc => break,
                    KeyCode::Char(c) => input.push(c),
                    KeyCode::Backspace => {
                        input.pop();
                    }
                    KeyCode::Enter if !input.trim().is_empty() => {
                        let prompt = std::mem::take(&mut input);
                        messages.push(format!("> {prompt}"));

                        let response = ai::call_ai(&prompt);
                        messages.push(format!("{response}"));
                    }
                    _ => {}
                }
            }
        }
        Ok(())
    })
}
