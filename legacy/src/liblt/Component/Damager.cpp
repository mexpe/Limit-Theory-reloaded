#include "Damager.h"
#include "Collidable.h"
#include "Integrity.h"
#include "Motion.h"
#include "Pilotable.h"

#include "Game/Events.h"
#include "Game/Object.h"
#include "Game/Graphics/Effects.h"

bool ComponentDamager::Hit(
  ObjectT* self,
  Object const& dest,
  Position const& position,
  float dt)
{
  ComponentCollidable* collidable = dest->GetCollidable();
  if (!collidable || !dest->CanCollide(self))
    return false;

  if (source != dest->GetRoot().t) {
    collidable->Collide(dest, self, position, position);

    float scale = 2.0f * source->GetRadius();
    Effect_SmallPlume(position, dest->GetVelocity(), type->color, scale);

    /* If the object can be damaged, damage it appropriately. */
    Damage damage = type->damage *
      (type->type == WeaponClass_Beam ? (source->GetPowerFraction() * dt) : 1.0f);

    if (dest->GetType() == ObjectType_Asteroid ||
        dest->GetType() == ObjectType_AsteroidRich) {
      if (!dest->IsDeleted() && damage > 0) {
        float blastSize = dest->GetRadius() * 0.25f;
        if (blastSize < 2.0f) blastSize = 2.0f;
        if (blastSize > 80.0f) blastSize = 80.0f;
        Effect_SmallPlume(dest->GetPos(), dest->GetVelocity(),
                          V3(1.0f, 0.65f, 0.3f), blastSize);
        dest->Delete();
      }
    } else {
      Event_Damage(source, dest, damage);
    }
  }

  return true;
}
