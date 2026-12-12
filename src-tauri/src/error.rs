use serde::ser::SerializeStruct;
use serde::{Serialize, Serializer};

/// Errors returned to the frontend. Serialized as `{ "kind": ..., "message": ... }`.
#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("{0}")]
    Validation(String),
    #[error("{0}")]
    NotFound(String),
    #[error(transparent)]
    Storage(#[from] rusqlite::Error),
    #[error(transparent)]
    Io(#[from] std::io::Error),
    #[error("{0}")]
    Internal(String),
}

impl AppError {
    fn kind(&self) -> &'static str {
        match self {
            Self::Validation(_) => "validation",
            Self::NotFound(_) => "notFound",
            Self::Storage(_) => "storage",
            Self::Io(_) => "io",
            Self::Internal(_) => "internal",
        }
    }
}

impl Serialize for AppError {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        // Errors reach the frontend only through this impl, so it is the one place that logs them.
        if !matches!(self, Self::Validation(_) | Self::NotFound(_)) {
            log::error!("{self}");
        }

        let mut state = serializer.serialize_struct("AppError", 2)?;
        state.serialize_field("kind", self.kind())?;
        state.serialize_field("message", &self.to_string())?;
        state.end()
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::AppError;

    #[test]
    fn serializes_to_kind_and_message() {
        let value =
            serde_json::to_value(AppError::NotFound("item abc was not found".into())).unwrap();

        assert_eq!(
            value,
            json!({ "kind": "notFound", "message": "item abc was not found" })
        );
    }

    #[test]
    fn maps_every_variant_to_its_kind() {
        let cases = [
            (AppError::Validation("bad input".into()), "validation"),
            (AppError::NotFound("missing".into()), "notFound"),
            (
                AppError::Storage(rusqlite::Error::QueryReturnedNoRows),
                "storage",
            ),
            (AppError::Io(std::io::Error::other("disk")), "io"),
            (AppError::Internal("unexpected".into()), "internal"),
        ];

        for (error, kind) in cases {
            let value = serde_json::to_value(&error).unwrap();
            assert_eq!(value["kind"], kind);
            assert!(value["message"].is_string());
        }
    }
}
