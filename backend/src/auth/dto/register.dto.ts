import {
  IsEmail,
  IsString,
  MinLength,
  IsNotEmpty,
  IsOptional,
  ValidateIf,
} from 'class-validator';

export class RegisterDto {
  // Required: the primary (Higher) Admin who owns the company workspace
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(6)
  password!: string;

  @IsString()
  @IsNotEmpty()
  companyName!: string;

  // Optional: second Higher Admin (temporary password, must be changed on first login)
  @IsOptional()
  @ValidateIf((o) => o.secondAdminEmail !== '')
  @IsEmail()
  secondAdminEmail?: string;

  @IsOptional()
  @IsString()
  @MinLength(6)
  secondAdminPassword?: string;

  // Optional: Procurement Officer (temporary password, must be changed on first login)
  @IsOptional()
  @ValidateIf((o) => o.officerEmail !== '')
  @IsEmail()
  officerEmail?: string;

  @IsOptional()
  @IsString()
  @MinLength(6)
  officerPassword?: string;
}
