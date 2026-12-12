//! Input validation shared by every item command.

use crate::error::AppError;

use super::model::{ItemPatch, NewItem};

pub const TITLE_MAX_CHARS: usize = 200;
pub const NOTES_MAX_CHARS: usize = 10_000;

/// Trims the title and checks both lengths. Returns the normalized input.
pub fn validate_new_item(input: NewItem) -> Result<NewItem, AppError> {
    Ok(NewItem {
        title: validate_title(&input.title)?,
        notes: input.notes.map(validate_notes).transpose()?,
    })
}

/// Validates only the fields the patch sets. Unset fields stay unset.
pub fn validate_patch(patch: ItemPatch) -> Result<ItemPatch, AppError> {
    Ok(ItemPatch {
        title: patch.title.as_deref().map(validate_title).transpose()?,
        notes: patch.notes.map(validate_notes).transpose()?,
        done: patch.done,
    })
}

fn validate_title(raw: &str) -> Result<String, AppError> {
    let title = raw.trim();
    match title.chars().count() {
        0 => Err(AppError::Validation("title must not be empty".into())),
        count if count > TITLE_MAX_CHARS => Err(AppError::Validation(format!(
            "title must be at most {TITLE_MAX_CHARS} characters"
        ))),
        _ => Ok(title.to_owned()),
    }
}

fn validate_notes(notes: String) -> Result<String, AppError> {
    if notes.chars().count() > NOTES_MAX_CHARS {
        return Err(AppError::Validation(format!(
            "notes must be at most {NOTES_MAX_CHARS} characters"
        )));
    }
    Ok(notes)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn trims_the_title() {
        assert_eq!(validate_title("  Buy milk \n").unwrap(), "Buy milk");
    }

    #[test]
    fn rejects_a_blank_title() {
        let error = validate_title("   ").unwrap_err();

        assert!(matches!(error, AppError::Validation(_)));
    }

    #[test]
    fn accepts_a_title_of_exactly_the_maximum_length() {
        let title = "a".repeat(TITLE_MAX_CHARS);

        assert_eq!(validate_title(&title).unwrap(), title);
    }

    #[test]
    fn rejects_a_title_one_character_too_long() {
        let title = "a".repeat(TITLE_MAX_CHARS + 1);

        assert!(matches!(
            validate_title(&title),
            Err(AppError::Validation(_))
        ));
    }

    #[test]
    fn counts_characters_not_bytes() {
        // Each "é" is two bytes in UTF-8, so 200 of them are 400 bytes but still valid.
        let title = "é".repeat(TITLE_MAX_CHARS);

        assert!(validate_title(&title).is_ok());
    }

    #[test]
    fn enforces_the_notes_limit() {
        let at_limit = "n".repeat(NOTES_MAX_CHARS);
        let over_limit = "n".repeat(NOTES_MAX_CHARS + 1);

        assert!(validate_notes(at_limit).is_ok());
        assert!(matches!(
            validate_notes(over_limit),
            Err(AppError::Validation(_))
        ));
    }

    #[test]
    fn new_item_without_notes_is_valid() {
        let input = validate_new_item(NewItem {
            title: " Plan the week ".into(),
            notes: None,
        })
        .unwrap();

        assert_eq!(input.title, "Plan the week");
        assert_eq!(input.notes, None);
    }

    #[test]
    fn patch_validates_only_the_fields_it_sets() {
        let done_only = validate_patch(ItemPatch {
            done: Some(true),
            ..Default::default()
        });
        let blank_title = validate_patch(ItemPatch {
            title: Some("  ".into()),
            ..Default::default()
        });

        assert_eq!(done_only.unwrap().done, Some(true));
        assert!(matches!(blank_title, Err(AppError::Validation(_))));
    }
}
