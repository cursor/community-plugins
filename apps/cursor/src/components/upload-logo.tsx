"use client";

import { PlusIcon } from "lucide-react";
import Image from "next/image";
import { type ChangeEvent, type DragEvent, useRef, useState } from "react";
import { toast } from "sonner";
import type { UploadTarget } from "@/actions/create-upload-url";
import { createClient } from "@/utils/supabase/client";
import { uploadImage } from "@/utils/upload-image";

interface UploadLogoProps {
  onUpload?: (url: string) => void;
  target: UploadTarget;
  image?: string | null;
}

const MAX_FILE_SIZE = 1024 * 1024; // 1MB in bytes

export default function UploadLogo({
  onUpload,
  target,
  image,
}: UploadLogoProps) {
  const [preview, setPreview] = useState<string | null>(image ?? null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      toast.error("Image must be smaller than 1MB.");
      return;
    }

    const supabase = createClient();
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      toast.error("Please sign in to upload an image.");
      return;
    }

    const previousPreview = preview;
    setIsUploading(true);

    // Show an optimistic preview while uploading; revert if the upload fails.
    let allowReaderPreview = true;
    const reader = new FileReader();
    reader.onload = (e) => {
      if (!allowReaderPreview) return;
      setPreview(e.target?.result as string);
    };
    reader.readAsDataURL(file);

    try {
      const publicUrl = await uploadImage(file, target);
      allowReaderPreview = false;
      setPreview(publicUrl);
      onUpload?.(publicUrl);
    } catch (error) {
      console.error("Error uploading file:", error);
      allowReaderPreview = false;
      setPreview(previousPreview);
      toast.error(
        error instanceof Error ? error.message : "Failed to upload image.",
      );
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleDrop = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (isUploading) return;

    const file = e.dataTransfer.files[0];
    if (file) {
      handleFile(file);
    }
  };

  // preventDefault is required for the drop event to fire.
  const handleDragOver = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  const handleClick = () => {
    if (isUploading) return;
    fileInputRef.current?.click();
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={handleFileInput}
        accept="image/*"
      />

      <button
        type="button"
        aria-label="Upload logo"
        disabled={isUploading}
        className={`relative block w-[80px] h-[80px] border border-border 
           transition-colors duration-200 cursor-pointer disabled:opacity-60`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onClick={handleClick}
        style={{
          backgroundImage: `repeating-linear-gradient(
            -60deg,
            transparent,
            transparent 1px,
            #2C2C2C 1px,
            #2C2C2C 2px,
            transparent 2px,
            transparent 6px
          )`,
        }}
      >
        {preview ? (
          <Image
            src={preview}
            alt="Logo preview"
            fill
            className="object-cover rounded-lg"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-primary">
            <PlusIcon className="size-4" />
          </div>
        )}

        {isUploading && (
          <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/50 text-[10px] font-medium text-white">
            Uploading...
          </div>
        )}
      </button>
    </>
  );
}
